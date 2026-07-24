# Judge runbook — target 90 seconds

**0–10s — Problem**  
“Supplier bids are commercially sensitive, but procurement still needs verifiable execution. Public chains expose too much; legacy SaaS proves too little.”

**10–30s — Private input**  
Open RFQ-0042. Point to three `PRIVATE INPUT` supplier bids and the public RFQ/bundle commitments. Explain that the live FCC path encrypts the private payload for the TEE.

**30–50s — Confidential decision**  
Run the evaluation. Show only the winning supplier, policy commitment and decision commitment. Expand audit trace only if asked. Explain that the same deterministic core is placed inside the FCC extension.

**50–75s — Flare-native settlement**  
Show the Coston2 evidence panel. The escrow checks the TEE signature whose digest binds buyer, token, amount, RFQ, bid bundle, winner and deadline. Settlement uses FTestXRP on Coston2 / FXRP-compatible ERC-20 on Flare. XRP/USD comes from FTSOv2 resolved through FlareContractRegistry.

**75–90s — Close**  
“Private sourcing in; verifiable award and interoperable XRP settlement out. SignalProcure turns Flare into the execution layer for confidential machine-to-machine procurement.”

## Never say unless proven
- hardware-backed attestation when using Flare's documented simulated-TEE Coston2 mode;
- “real suppliers” for the synthetic demo cards;
- “FXRP mainnet settlement” when the transaction is FTestXRP on Coston2;
- user/GMV/partner traction without evidence.
