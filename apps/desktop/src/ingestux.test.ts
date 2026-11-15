import { afterEach, describe, expect, it } from "vitest";
import { clearSessions, entryMarker, getSession, kindCounts, LogBook, LOG_MAX_LINES, setStatus, statusLabel } from "./logic";
import { localizeError, setLanguage } from "./i18n";

afterEach(() => { setLanguage("en"); clearSessions(); });

describe("log book", () => {
  it("marks entries as running, finished or failed", () => {
    const b = new LogBook();
    b.begin("ingest-log", "Ingest: demo", 1000);
    b.append("ingest-log", "line 1");
    b.append("stack-log", "dropped");
    expect(b.entries[0]).toMatchObject({ state: "running", lines: ["line 1"] });
    expect(entryMarker(b.entries[0])).toContain("running");
    b.end("ingest-log", 0, 2000);
    expect(b.entries[0]).toMatchObject({ state: "ok", ended: 2000 });
    expect(entryMarker(b.entries[0])).toContain("✓ finished");
    b.begin("stack-log", "Start", 3000);
    b.end("stack-log", 2, 4000);
    expect(entryMarker(b.entries[1])).toContain("✗ failed (exit 2)");
    b.begin("stack-log", "Stop", 5000);
    b.end("stack-log", undefined, 6000);
    expect(entryMarker(b.entries[2])).not.toContain("exit");
    b.begin("ingest-log", "Ingest", 7000);
    b.end("ingest-log", 130, 8000);
    expect(entryMarker(b.entries[3])).toContain("cancelled");
  });

  it("ignores lines and ends without an open entry and caps the lines", () => {
    const b = new LogBook();
    b.end("x", 0);
    b.append("x", "a");
    expect(b.entries).toEqual([]);
    b.begin("x", "t");
    for (let i = 0; i < LOG_MAX_LINES + 5; i++) b.append("x", String(i));
    expect(b.tail("x")).toHaveLength(LOG_MAX_LINES);
    expect(b.tail("x")[0]).toBe("5");
  });
});

describe("ingest session", () => {
  it("keeps the selection per project and notifies on status changes", () => {
    getSession("a").paths = ["/data"];
    expect(getSession("a").paths).toEqual(["/data"]);
    expect(getSession("b")).toMatchObject({ paths: [], status: "idle" });
    let n = 0;
    getSession("a").notify = () => n++;
    setStatus(getSession("a"), "running");
    setStatus(getSession("a"), "failed", 3);
    expect(n).toBe(2);
    expect(statusLabel(getSession("a"))).toBe("✗ Failed (exit 3)");
    setStatus(getSession("a"), "idle");
    expect(statusLabel(getSession("a"))).toBe("");
  });
});

describe("formatting", () => {
  it("counts files per kind, largest first", () => {
    expect(kindCounts({ other: 2, "architecture-doc": 1, code: 2 })).toBe("code: 2, other: 2, architecture-doc: 1");
    expect(kindCounts({})).toBe("");
  });

  it("localizes the missing project error", () => {
    const raw = `\u001fingest_project_missing\u001f{"project":"teastore"}\u001fProject 'teastore' does not exist on the server.`;
    expect(localizeError(raw)).toContain("'teastore' does not exist on the server");
    setLanguage("de");
    expect(localizeError(raw)).toContain("existiert nicht auf dem Server");
  });
});
