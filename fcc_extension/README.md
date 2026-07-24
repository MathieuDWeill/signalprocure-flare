# FCC extension core

`handler_core.py` is the confidential business logic to place inside Flare's **official FCC Python extension scaffold**.

It deliberately does **not** pretend to implement Flare's current proxy/registry plumbing. The official FCC scaffold handles:

- instruction watching and routing;
- ECIES decryption inside the TEE;
- machine registration/attestation;
- signed result submission.

SignalProcure's handler does:

1. decode the decrypted procurement payload;
2. verify the bid-bundle commitment;
3. execute the deterministic procurement policy;
4. return only the winner wallet + commitments + engine version;
5. never return losing bids or their commercial terms.

## Port into the official scaffold

Follow the current Flare guide at `https://dev.flare.network/fcc/guides/sign-extension` and select the Python implementation. Keep Flare's `python/base/` framework intact. Adapt the app handler so decrypted instruction bytes are passed to `evaluate_private_payload()`, then ABI/package the returned public result using the scaffold's official result mechanism.

For a Coston2 hackathon demo, Flare documents **local simulated TEE against the real Coston2 chain** (`SIMULATED_TEE=true`, `LOCAL_MODE=false`). Label this accurately in the submission; do not describe simulated attestation as hardware-backed.
