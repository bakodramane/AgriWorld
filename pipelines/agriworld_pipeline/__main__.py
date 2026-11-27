"""Command line: python -m agriworld_pipeline {discover,download,prepare,validate,all}."""

from __future__ import annotations

import argparse
import logging
import sys


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="agriworld_pipeline", description="AgriWorld FAOSTAT data pipeline")
    parser.add_argument("command", choices=["discover", "download", "prepare", "validate", "all"])
    parser.add_argument("--force", action="store_true", help="re-download even when unchanged")
    parser.add_argument("-v", "--verbose", action="store_true")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.DEBUG if args.verbose else logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    from . import pipeline
    from .validation import checks

    if args.command in ("discover",):
        pipeline.discover()
    if args.command in ("download", "all"):
        pipeline.download_all(force=args.force)
    if args.command in ("prepare", "all"):
        pipeline.prepare()
    if args.command in ("validate", "all"):
        return 0 if checks.run_validation() else 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
