import argparse
import os
import sys
from collections.abc import Sequence

from sandman_mcp.client import Client
from sandman_mcp.server import build_server

DEFAULT_URL = "http://127.0.0.1:8080"


def main(argv: Sequence[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        prog="sandman-mcp",
        description=f"Token from $SANDMAN_TOKEN, base URL from $SANDMAN_URL (default {DEFAULT_URL}).",
    )
    p.add_argument("--transport", choices=["stdio", "streamable-http"], default="stdio")
    p.add_argument("--port", type=int, default=8000, help="port of streamable-http (binds 127.0.0.1)")
    args = p.parse_args(argv)
    token = os.environ.get("SANDMAN_TOKEN", "")
    if not token:
        p.error("no token: set SANDMAN_TOKEN")
    client = Client(os.environ.get("SANDMAN_URL") or DEFAULT_URL, token)
    build_server(client, host="127.0.0.1", port=args.port).run(args.transport)
    return 0


if __name__ == "__main__":
    sys.exit(main())
