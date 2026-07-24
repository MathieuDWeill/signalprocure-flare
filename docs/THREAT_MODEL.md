# Threat model

## Protected
Raw supplier prices, quality/risk inputs, losing bids, buyer policy details that should remain inside the confidential execution boundary.

## Public by design
Purchase token/amount (escrow), commitments, winning settlement wallet, decision commitment, events, and eventual token movement.

## Defenses implemented
- RFQ and bid-bundle commitments bind the off-chain/private inputs.
- TEE decision digest binds chain ID, escrow address, purchase ID, buyer, token, amount, winner, both commitments and deadline.
- Low-s ECDSA validation reduces signature malleability.
- Decision deadline prevents indefinite locked funds and buyer cancellation races while a decision is valid.
- State transitions occur before token calls and a reentrancy guard protects funding/refund/settlement.
- FlareContractRegistry resolves FTSOv2 dynamically.
- UI distinguishes local simulation from Coston2 evidence.

## Prototype risks / not solved
- Single `teeSigner` administration is a hackathon trust simplification; production should bind verification to FCC registry/attestation semantics rather than an owner-rotatable signer alone.
- No arbitration, partial delivery, milestone release, sanctions/compliance, supplier identity proof or upgrade governance.
- ERC-20 escrow does not solve FAsset mint/redeem liquidity UX by itself.
- Confidentiality depends on the actual FCC deployment and operational channel; local demo evaluation is not confidential computing.
