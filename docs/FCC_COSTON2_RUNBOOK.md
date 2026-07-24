# FCC + Coston2 finalization runbook

This file is deliberately operational. Re-verify the current Flare Developer Hub before executing because FCC is still evolving.

## Current documented FCC testing mode (verified 2026-07-24)
Flare's current FCC examples support a **local simulated TEE connected to the real Coston2 chain**. The official flow uses Docker services for the extension, proxy and Redis; an HTTPS tunnel; Coston2 deployment/registration tooling; and `SIMULATED_TEE=true` while `LOCAL_MODE=false`.

The private-key example documents selecting Python with:

```bash
./scripts/use-chain.sh local coston2 python
```

Then configure the funded Coston2 deployer/owner in the scaffold, run its pre-build/registration flow, start the services and complete the extension post-setup. Keep SignalProcure's `fcc_extension/handler_core.py` as the business-logic core and adapt only the scaffold-specific decode/result envelope around it.

## SignalProcure chain sequence

1. `npm run preflight:coston2`
2. `npm run deploy:coston2`
3. Obtain test assets from the official Coston2 faucet. Current Flare docs list C2FLR, FXRP/FTestXRP and USDT0 test assets through the faucet.
4. `npm run prepare:coston2` — writes `artifacts/coston2_purchase_pending.json` after create/fund/requestDecision transactions.
5. Submit the corresponding private payload through the registered SignalProcure FCC extension.
6. Capture the exact `ActionResult.Data`, `ActionResult.ID`, submission tag, status and signature returned by the FCC flow. SignalProcure now verifies the current official `TEE_ACTION_RESULT` domain-separated ActionResult signature directly.
7. Export:

```bash
export FCC_RESULT_DATA=0x...
export FCC_ACTION_ID=0x...
export FCC_SUBMISSION_TAG=submit
export FCC_STATUS=1
export FCC_SIGNATURE=0x...
```

8. `npm run finalize:coston2` — verifies the decision on-chain, settles, and writes `artifacts/e2e.json` with explorer links.
9. Record the FCC mode separately in the readiness report: `simulated TEE on real Coston2` unless a real Confidential Space deployment was actually used.

## Do not blur these proof levels
- `artifacts/local_e2e.json`: local Hardhat cryptographic integration only.
- `artifacts/deployment.json`: real Coston2 contract deployment.
- `artifacts/coston2_purchase_pending.json`: real Coston2 purchase awaiting FCC result.
- `artifacts/e2e.json`: real Coston2 award + settlement transactions.
- FCC attestation/mode: separate evidence from the official FCC scaffold; never infer it from the escrow transaction alone.
