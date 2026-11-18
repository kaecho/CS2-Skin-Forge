#!/usr/bin/env python3
"""Backward-compatible entrypoint delegating to scripts/sync_data.py."""

import sys
from sync_data import sync_all

if __name__ == "__main__":
    sync_all()
    sys.exit(0)
