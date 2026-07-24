#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m venv .venv >/dev/null 2>&1 || true
source .venv/bin/activate
pip install -q -r requirements.txt
python -m pytest -q
trap 'kill 0' EXIT
uvicorn app.api:app --host 127.0.0.1 --port 8000 &
streamlit run app/ui.py --server.address 127.0.0.1 --server.port 8501
