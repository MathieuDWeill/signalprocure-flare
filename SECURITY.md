# Security Policy

SignalProcure is hackathon prototype software. It has not been audited and must not be used for production procurement, custody, or settlement without independent review.

## Reporting

Please report suspected vulnerabilities privately through the repository owner's preferred contact channel. Do not open public issues containing exploit details, private keys, FCC/indexer credentials, or unpublished operational endpoints.

## Secrets

Never commit:

- `.env`
- private keys
- FCC indexer credentials
- database credentials
- long-lived API tokens
- local FCC proxy configuration files

The repository intentionally ignores `.env`, `.fcc/`, `external/`, and local build/cache directories.

## Scope

Security-relevant code includes:

- `contracts/SignalProcureEscrow.sol`
- `fcc_extension/handler_core.py`
- `fcc_extension/official_handlers.py`
- `scripts/verify_coston2_readonly.js`

The Coston2 demo uses the official Flare Confidential Compute simulated-TEE developer workflow. It does not claim hardware-backed attestation.
