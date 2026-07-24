# Codex finalization checklist

The repo is intentionally one integration step short of claiming live FCC/Coston2 evidence. Finish the real proof, not the product concept.

## Current verified local state
- Python policy/API/FCC-core tests: expected **8 passing**.
- Solidity suite is authored but npm dependency installation could not be completed in the packaging environment; compile/test it first.
- No Coston2 deployment is claimed until `artifacts/deployment.json` exists from the deploy script.
- No end-to-end transaction is claimed until you create `artifacts/e2e.json` from real receipts.

## Required finish
1. Hardhat compile + 5 contract tests.
2. Coston2 protocol preflight.
3. Official FCC Python scaffold integration using `fcc_extension/handler_core.py`.
4. Deploy escrow to Coston2.
5. Execute FTestXRP-backed end-to-end award and settlement.
6. Persist addresses/tx hashes and wire them into the UI.
7. Generate DoraHacks final copy and readiness report.
8. Record a concise demo using `docs/JUDGE_RUNBOOK.md`.

## Acceptance criteria
A judge can clone the repo, see passing tests, inspect exactly which data stays private, identify meaningful Flare usage, open real Coston2 transactions, and distinguish simulated TEE from production attestation without ambiguity.


## v3 critical integration note
The contract no longer relies on a custom winner digest for the production path. Use `relayFccDecision()` and pass the exact FCC `ActionResult.Data`, action ID, submission tag, status and signature. See `fcc_extension/RESULT_DATA_SCHEMA.md` and `docs/FCC_COSTON2_RUNBOOK.md`. Do not add a second custom signer path unless the official Flare framework itself changes.
