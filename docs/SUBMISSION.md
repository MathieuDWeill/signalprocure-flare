# DoraHacks Submission Draft

## Project name
SignalProcure

## Selected bounties
- Confidential Compute Apps
- Interoperable Asset Products

## Short product description
SignalProcure is a private procurement execution layer for companies and AI agents. Supplier bids and commercial terms are evaluated confidentially in Flare Confidential Compute; only a signed award decision and commitments are revealed on-chain. The selected supplier can then be paid from FXRP escrow on Flare.

## Target user
Procurement teams, marketplaces, autonomous commerce agents, and companies sourcing internationally.

## Problem
Supplier bids contain commercially sensitive information. Publishing them on-chain destroys confidentiality; keeping the entire process off-chain makes award and settlement evidence difficult to verify across organizations.

## Flare usage
**FCC:** encrypted bid evaluation and TEE-signed award decision.  
**FXRP/FAssets:** interoperable settlement asset for the award.  
**FTSOv2:** XRP/USD reference feed for transparent on-chain valuation.

## What was built during the program
- procurement escrow contract on Flare EVM
- TEE-signed award verification
- private-evaluation architecture and FCC adapter
- FXRP-compatible settlement flow
- FTSOv2 price integration
- API, judge UI, tests, deploy scripts and evidence UX

## Demo
TODO: paste live app URL

## Video
TODO: paste <= 3 minute video URL

## GitHub
TODO: paste public repository URL

## Deployment
Network: Coston2  
SignalProcureEscrow: TODO  
FXRP: TODO  
TEE extension / signer: TODO  
Demo transaction: TODO  
Explorer: TODO

## Distribution / traction
Do not fabricate traction. Add only real evidence: supplier/procurement conversations, pilot interest, demo users, GitHub engagement, or partner feedback.

## Roadmap
1. production FCC extension for encrypted supplier evaluation
2. supplier identity / compliance policy modules
3. FDC-backed external delivery/payment evidence
4. dispute/arbitration and milestone escrow
5. agent-to-agent RFQ API and enterprise procurement connectors
