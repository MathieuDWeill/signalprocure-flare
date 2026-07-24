from __future__ import annotations
import hashlib, json
from datetime import datetime, timezone
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
INCLUDE=["contracts","app","fcc_extension","scripts","test","tests","docs"]
files=[]
for folder in INCLUDE:
    for p in sorted((ROOT/folder).rglob('*')):
        if p.is_file() and '__pycache__' not in p.parts:
            rel=p.relative_to(ROOT).as_posix()
            digest=hashlib.sha256(p.read_bytes()).hexdigest()
            files.append({"path":rel,"sha256":digest,"bytes":p.stat().st_size})
out={
 "generated_at":datetime.now(timezone.utc).isoformat(),
 "purpose":"Reproducible source manifest for hackathon judging. This is not a security audit.",
 "files":files,
}
manifest=ROOT/'artifacts'/'SOURCE_PROVENANCE.json'
manifest.parent.mkdir(exist_ok=True)
manifest.write_text(json.dumps(out,indent=2)+"\n")
print(f"wrote {manifest} ({len(files)} files)")
