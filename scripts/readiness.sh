#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== SignalProcure readiness =="
PYTHON_BIN="${PYTHON_BIN:-}"
if [ -z "$PYTHON_BIN" ]; then
  if [ -x ".venv312/bin/python" ]; then
    PYTHON_BIN=".venv312/bin/python"
  elif [ -x ".venv/bin/python" ]; then
    PYTHON_BIN=".venv/bin/python"
  elif command -v python3 >/dev/null 2>&1; then
    PYTHON_BIN="$(command -v python3)"
  else
    PYTHON_BIN="$(command -v python)"
  fi
fi
"$PYTHON_BIN" -m pytest -q
if command -v npm >/dev/null 2>&1 && [ -d node_modules ]; then
  npm run compile
  npm run test:contracts
else
  echo "WARN: node_modules missing; run npm install then npm run compile && npm run test:contracts"
fi
"$PYTHON_BIN" - <<'PY'
import json
from pathlib import Path
p=Path('artifacts/deployment.json')
if p.exists():
    d=json.loads(p.read_text())
    required=['chain_id','signalprocure_escrow','deployment_tx','flare_contract_registry','ftso_v2_resolved','tee_signer']
    missing=[k for k in required if not d.get(k)]
    print('deployment artifact:', 'OK' if not missing else f'MISSING {missing}')
else:
    print('deployment artifact: LOCAL ONLY (expected before Coston2 deploy)')
PY
