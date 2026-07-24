from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.core import demo_payload

artifact = ROOT / "artifacts" / "deployment.json"
deployment = json.loads(artifact.read_text()) if artifact.exists() else None
demo = demo_payload()

status = "Coston2 deployed" if deployment else "LOCAL ONLY — deploy before submission"
contract = deployment.get("signalprocure_escrow") if deployment else "<DEPLOY_ME>"
tx = deployment.get("deployment_tx") if deployment else "<DEPLOY_TX>"
tee = deployment.get("tee_signer") if deployment else "<FCC_TEE_SIGNER>"

body = f"""# SignalProcure — DoraHacks final copy

## Selected bounties
- Confidential Compute Apps
- Interoperable Asset Products

## One-liner
SignalProcure lets companies and AI agents evaluate supplier bids privately inside Flare Confidential Compute, publish only a verifiable award, and settle the winning supplier with FAssets-compatible XRP liquidity.

## Target user
Procurement teams, sourcing platforms, treasury teams, and autonomous purchasing agents that cannot reveal competitive bid terms on a public chain.

## Product flow
Private RFQ → encrypted bid bundle → deterministic policy in FCC → TEE-signed award → on-chain verification → FTestXRP/FXRP-compatible settlement.

## Flare integration
1. **FCC:** raw supplier bids and policy evaluation are designed to execute inside a TEE extension; only the winner and cryptographic commitments leave the private boundary.
2. **FAssets:** the escrow accepts the Coston2 FTestXRP ERC-20 (`0x0b6A3645c240605887a5532109323A3E12273dc7`) and is mainnet-FXRP compatible.
3. **FTSOv2:** XRP/USD is resolved through FlareContractRegistry and read from FTSOv2 for a protocol-native price reference.

## Evidence
- Status: **{status}**
- SignalProcureEscrow: `{contract}`
- Deployment transaction: `{tx}`
- FCC/simulated-TEE signer: `{tee}`
- RFQ commitment: `{demo['rfq_commitment']}`
- Bid bundle commitment: `{demo['bid_bundle_commitment']}`
- Policy commitment: `{demo['decision']['policy_commitment']}`

## What was built during Summer Signal
Flare-specific escrow, chain/domain-bound confidential award verification, FAssets settlement path, FTSOv2 registry integration, FCC handler core, deterministic procurement policy, API/UI, deployment evidence tooling, tests and judge documentation.

## Existing work disclosure
The general procurement-agent thesis predates Summer Signal. The Flare-specific smart contracts, FCC architecture/handler, Flare protocol integrations and hackathon demo are the new work represented by this repository. Update this paragraph against git history before submission.

## Integrity note
Synthetic suppliers in the demo are illustrative. Do not claim real users, live procurement spend, production FCC attestation, Coston2 transactions, or partner traction unless separately evidenced.

## Roadmap
Pilot private RFQs with design partners; add supplier credential proofs, disputes/milestone releases, stable-value quote conversion, and production-grade confidential deployment.
"""
out = ROOT / "artifacts" / "DORAHACKS_FINAL.md"
out.write_text(body)
print(out)
