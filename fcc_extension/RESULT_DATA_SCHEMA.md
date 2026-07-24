# SignalProcure FCC ActionResult.Data schema

The current official FCC node signs the complete `ActionResult` envelope. The SignalProcure extension must return `ActionResult.Data` as ABI-encoded values in this exact order:

```solidity
abi.encode(
    uint256 purchaseId,
    address contractAddr,
    address buyer,
    address token,
    uint256 amount,
    address supplier,
    bytes32 decisionCommitment,
    bytes32 rfqCommitment,
    bytes32 bidBundleCommitment,
    uint64 decisionDeadline
)
```

The escrow reconstructs the current FCC signature domain:

```text
ActionResult.Hash()
  = keccak256( keccak256(data) || actionId || keccak256(submissionTag) || status )

payloadHash
  = keccak256( abi.encode(bytes32("TEE_ACTION_RESULT"), chainId, ActionResult.Hash()) )

signature
  = EIP-191 personal-sign(payloadHash)
```

It then verifies that all purchase context fields in signed `data` equal the already-committed on-chain purchase before accepting the winning supplier.

This is intentionally stricter than signing only `(winner, commitment)`: a valid result cannot be moved to another contract, buyer, token, amount, RFQ, bid bundle, deadline or chain.
