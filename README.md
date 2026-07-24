# SignalProcure — Private Procurement Infrastructure on Flare

**Flare Summer Signal 2026**  
Target bounties: **Confidential Compute Apps** + **Interoperable Asset Products**

SignalProcure is a procurement execution layer for companies and AI agents. Buyers can commit an RFQ, keep supplier bids private, evaluate them under an explicit policy in Flare Confidential Compute, publish only the winning decision proof, and settle the award with an interoperable Flare asset such as FXRP.

> **One-line demo:** three suppliers bid privately; a procurement policy selects the winner; a TEE/FCC-compatible decision is verified on-chain; FTestXRP on Coston2 or FXRP-compatible escrow is released to the winning supplier.

## Current evidence status

This workspace is **local-demo ready, not live-Coston2 ready**.

- Local Python tests, Solidity tests and Hardhat cryptographic E2E pass.
- Coston2 preflight verifies chainId `114`, FlareContractRegistry, FtsoV2 and FTestXRP.
- No Coston2 deployment, FCC run, relay transaction or settlement transaction is claimed unless `artifacts/deployment.json` and `artifacts/e2e.json` exist.
- `artifacts/local_e2e.json` is local Hardhat evidence only. It is not FCC evidence and not Coston2 evidence.

See `artifacts/READINESS_REPORT.md` for the exact proof matrix and remaining manual actions.

## Why this exists

Public blockchains are a poor fit for sourcing if they reveal negotiated prices, supplier margins, maximum budgets, or scoring logic. Traditional procurement software keeps those inputs private but produces weak cross-company settlement proofs. SignalProcure combines confidential evaluation with on-chain commitments and settlement.

## Architecture

```text
Buyer / AI Agent
      |
      | RFQ + policy
      v
SignalProcure UI / API
      |
      | ECIES-encrypted supplier bid bundle
      v
Flare Confidential Compute (TEE)
      |
      | signed winning supplier + decision commitment
      v
SignalProcureEscrow.sol
      |                 \
      |                  \ FTSOv2 XRP/USD reference price
      |                   \
      v
FXRP / ERC-20 escrow settlement
      |
      v
Winning supplier
```

### Privacy model

Public on-chain state contains commitments, not raw bids. The intended Coston2 flow encrypts bid terms to the FCC extension public key. The TEE evaluates policy gates and weighted scoring, signs a compact result, and `SignalProcureEscrow.relayFccDecision()` verifies the FCC result. The escrow now verifies Flare FCC’s current domain-separated `ActionResult` signature format (`TEE_ACTION_RESULT` + chainId + `ActionResult.Hash()`). The signed `ActionResult.Data` binds contract, buyer, token, amount, purchase ID, winner, RFQ commitment, bid-bundle commitment and deadline, preventing cross-purchase or cross-contract substitution.

The repo also contains a deterministic **demo mode** evaluator so the product is runnable before the Coston2 FCC adapter is completed.

## What is implemented

- `SignalProcureEscrow.sol`
  - RFQ commitment
  - FXRP/ERC-20 escrow funding
  - bid bundle commitment
  - FCC `ActionResult` award relay
  - current `TEE_ACTION_RESULT` domain-separated signature verification
  - settlement/cancellation state machine
  - FTSOv2 XRP/USD feed read
- Python procurement engine with explicit policy gates and deterministic scoring
- FastAPI API
- Streamlit judge UI
- Solidity mocks and a 7-scenario Hardhat security/state-machine suite
- 8 passing Python tests covering policy, API, integrity evidence and FCC handler privacy
- Coston2 deployment script
- Framework-neutral FCC handler core ready to transplant into Flare’s official Python extension scaffold
- submission/judging documentation

## Run locally

### Python demo

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest -q
uvicorn app.api:app --reload
# second terminal
streamlit run app/ui.py
```

### Contracts

```bash
npm install
npm run compile
npm run test:contracts
```

## Deploy to Coston2

1. Fund a disposable test wallet with C2FLR from the Coston2 faucet.
2. Copy `.env.example` to `.env`.
3. Fill `DEPLOYER_PRIVATE_KEY` and the FCC `TEE_SIGNER_ADDRESS` used by the extension. FTSOv2 is resolved dynamically through FlareContractRegistry.
4. Deploy:

```bash
npm run deploy:coston2
```

5. `scripts/deploy.js` writes the real address and deployment transaction to `artifacts/deployment.json`.
6. Complete the official FCC scaffold integration and record real end-to-end transaction evidence in `artifacts/e2e.json`.

**Never commit the private key.**

## Flare integration

### 1. Flare Confidential Compute

FCC is the core privacy primitive. The production path should:

1. obtain the registered extension public key;
2. ABI-encode RFQ + bids + policy;
3. ECIES-encrypt the private payload;
4. submit an FCC instruction;
5. perform policy evaluation inside the TEE;
6. ABI-pack the winner plus complete purchase context into `ActionResult.Data`;
7. return the FCC-signed `ActionResult` and relay it to `SignalProcureEscrow.relayFccDecision()`;
8. verify the registered TEE signer and lock the award.

`app/fcc_adapter.py` is intentionally the isolated integration seam. The current Flare FCC docs still describe some registry wiring as in development, so the final Coston2 implementation should use the exact current interfaces/addresses from Flare at submission time.

### 2. FXRP / FAssets

The escrow accepts any ERC-20 address and is designed to use **FXRP** on Coston2 for the interoperable-asset track. This keeps the business flow stable while allowing the deployment to point at the current official FXRP token address.

### 3. FTSOv2

The contract exposes `xrpUsdPriceWei()` using the XRP/USD feed ID. This lets the application present procurement value in fiat terms without relying on a centralized price API for the on-chain reference.

## New work during Summer Signal

Use this section in the submission and update dates/commits before final submission:

**Built during the hackathon**
- Flare-specific procurement escrow
- FCC private-award architecture and adapter boundary
- TEE-signed decision relay
- FTSOv2 XRP/USD integration
- FXRP settlement path
- Flare-specific judge UI and evidence panel
- Coston2 deployment/test tooling

**Prior concept reused**
- General procurement-agent product thesis and sourcing workflow.

No pre-existing Flare smart contract or FCC integration is claimed as new unless the git history demonstrates it.

## Security assumptions / prototype limitations

This is hackathon software, not audited production infrastructure.

- FCC registry dispatch and ECIES encryption require final wiring to the current Coston2 deployment.
- Token handling assumes a conventional ERC-20 returning `bool`.
- No arbitration/dispute module is implemented.
- No upgradeability.
- No production access-control framework.
- The local evaluator demonstrates policy semantics but is **not** a privacy substitute for FCC.

## Judge demo — 90 seconds

1. Open the app and show RFQ-0042: 1,600 precision actuator housings, €18,400 budget.
2. Show three supplier cards marked **PRIVATE INPUT**.
3. Click **Run private supplier evaluation**.
4. Explain: raw bids stay encrypted; the TEE returns only winner + decision commitment.
5. Show the winning supplier, savings, and commitment.
6. If real Coston2 artifacts exist, show the contract and FTestXRP transaction evidence in the evidence panel. Otherwise state plainly: **LOCAL / SIMULATED ONLY**.
7. Close with: **“Private sourcing in; verifiable award and interoperable settlement out.”**

## Submission checklist

See [`docs/SUBMISSION.md`](docs/SUBMISSION.md) and [`docs/CODEX_FINALIZE.md`](docs/CODEX_FINALIZE.md).


## Fastest judge-ready path

```bash
python -m pytest -q                 # expected locally: 7 passed
npm install --no-audit --no-fund
npm run compile
npm run test:contracts              # 7 authored contract scenarios
npm run preflight:coston2           # verifies chain + registry + FTestXRP
./scripts/readiness.sh
```

See `CODEX_PROMPT.txt` for the autonomous final integration sequence and `docs/JUDGE_RUNBOOK.md` for the 90-second demo.

## Local cryptographic E2E — no Flare claims

After installing npm dependencies, run:

```bash
npm run e2e:local
```

This deploys the escrow, token, registry and FTSO mocks on Hardhat, creates/funds a purchase, signs the exact contract digest with a dedicated local TEE signer, relays the award and settles the supplier. It writes `artifacts/local_e2e.json`.

**Important:** this artifact proves local contract/signature/state-machine integration only. It is deliberately labelled **not Coston2 / not FCC evidence**. The final hackathon proof remains a real Coston2 FCC flow captured in `artifacts/e2e.json`.

## Reproducible source manifest

```bash
python scripts/generate_provenance.py
```

This creates `artifacts/SOURCE_PROVENANCE.json` with SHA-256 hashes for the implementation, tests and docs. It gives judges a reproducible snapshot without pretending to be a security audit.

## Judge pack

- `docs/JUDGE_RUNBOOK.md` — 90-second navigation
- `docs/JUDGE_FAQ.md` — anticipated technical/product questions
- `docs/VIDEO_SCRIPT.md` — narration timed to 90 seconds
- `docs/SCORECARD.md` — direct mapping to Summer Signal judging criteria
