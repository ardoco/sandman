#!/bin/sh
# Backup of a running SANDMAN stack: Neo4j dump (brief neo4j stop), SQLite online backups, artifact store.
# Usage: scripts/backup.sh [--out DIR] [--keep N] [--include-secrets]
set -eu
. "$(dirname "$0")/backup-common.sh"

out=$ROOT/backups keep=${BACKUP_KEEP:-7} secrets=0
while [ $# -gt 0 ]; do
  case $1 in
    --out) [ $# -ge 2 ] || die "--out needs a directory"; out=$2; shift 2 ;;
    --keep) [ $# -ge 2 ] || die "--keep needs a number"; keep=$2; shift 2 ;;
    --include-secrets) secrets=1; shift ;;
    *) die "usage: backup.sh [--out DIR] [--keep N] [--include-secrets]" ;;
  esac
done
case $keep in ''|*[!0-9]*) die "--keep needs a number" ;; esac

umask 077
mkdir -p "$out"
work=$(mktemp -d)
stopped_neo4j=0
cleanup() {
  if [ "$stopped_neo4j" = 1 ]; then
    dc start neo4j >/dev/null 2>&1 || true
  fi
  rm -rf "$work"
}
trap cleanup EXIT

for s in neo4j orchestrator query-service; do
  [ -n "$(dc ps -q --status running "$s")" ] || die "service $s is not running; start the stack first"
done

PYBK='import glob, os, sqlite3
os.makedirs("/tmp/bk", exist_ok=True)
for p in sorted(glob.glob("/data/*.db")):
    src = sqlite3.connect(p)
    dst = sqlite3.connect("/tmp/bk/" + os.path.basename(p))
    src.backup(dst)
    print("%s %d" % (os.path.basename(p), dst.execute("PRAGMA user_version").fetchone()[0]))
    dst.close()
    src.close()'
sqlite_backup() {
  dc exec -T "$1" python -c "$PYBK" >> "$work/versions"
  dc exec -T "$1" sh -c 'tar -C /tmp/bk -cf - . ; s=$?; rm -rf /tmp/bk; exit $s' > "$work/sqlite-$1.tar"
}

: > "$work/versions"
dc exec -T query-service tar -C /artifacts -cf - . > "$work/artifact-store.tar"
sqlite_backup orchestrator
sqlite_backup query-service
[ -z "$(dc ps -q --status running dashboard)" ] || sqlite_backup dashboard

kgv=$(kg_version | tr -d '\r')
case $kgv in ''|*[!0-9]*) die "cannot read the KG SchemaVersion" ;; esac

# Neo4j Community has no online backup: briefly stop neo4j for a crash-consistent neo4j-admin dump, then restart it.
dc stop neo4j >/dev/null
stopped_neo4j=1
dc run --rm --no-deps -T --entrypoint neo4j-admin neo4j database dump neo4j --to-stdout > "$work/neo4j.dump"
dc start neo4j >/dev/null
stopped_neo4j=0

[ "$secrets" = 0 ] || {
  echo "WARNING: the archive will contain deploy/secrets. Store it encrypted and never share it." >&2
  tar -C "$ROOT/deploy" -cf "$work/secrets.tar" secrets
}

stamp=$(date -u +%Y%m%dT%H%M%SZ)
{
  echo '{'
  echo "  \"formatVersion\": $FORMAT,"
  echo "  \"createdAt\": \"$stamp\","
  echo "  \"project\": \"$PROJECT\","
  echo "  \"gitCommit\": \"$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo unknown)\","
  echo "  \"kgSchemaVersion\": $kgv,"
  echo "  \"neo4jImage\": \"$(neo4j_image)\","
  echo "  \"secretsIncluded\": $([ "$secrets" = 1 ] && echo true || echo false),"
  echo '  "sqliteUserVersion": {'
  sed 's/^\(.*\) \([0-9]*\)$/    "\1": \2,/' "$work/versions" | sed '$ s/,$//'
  echo '  },'
  echo '  "images": ['
  dc config --images | sort -u | sed 's/.*/    "&",/' | sed '$ s/,$//'
  echo '  ]'
  echo '}'
} > "$work/manifest.json"
rm "$work/versions"

name=$PROJECT-backup-$stamp.tar.gz
(cd "$work" && tar -czf "$out/$name" ./*)
(cd "$out" && sha256 "$name" > "$name.sha256")

if [ "$keep" -gt 0 ]; then
  ls -1t "$out/$PROJECT"-backup-*.tar.gz | tail -n +$((keep + 1)) | while read -r old; do rm -f "$old" "$old.sha256"; done
fi
echo "backup written: $out/$name"
