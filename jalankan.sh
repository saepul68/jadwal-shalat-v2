#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if command -v python3 >/dev/null 2>&1; then
  exec python3 app.py
elif command -v python >/dev/null 2>&1; then
  exec python app.py
else
  echo "Python tidak ditemukan. Silakan install Python 3 terlebih dahulu."
  exit 1
fi
