"""Framework-neutral business logic for the SignalProcure FCC extension.

The official Flare FCC scaffold should own instruction decoding, ECIES decryption,
ActionResult construction/signing and proxy submission. This module owns the private
procurement computation and the exact public fields that must be ABI-packed into
ActionResult.Data for SignalProcureEscrow.relayFccDecision().
"""
from __future__ import annotations

import json
from dataclasses import asdict

from app.core import Bid, Policy, canonical_json, commitment, score_bids

FCC_RESULT_VERSION = "signalprocure-fcc-result-v2"
FCC_RESULT_ABI = (
    "(uint256 purchaseId,address contractAddr,address buyer,address token,uint256 amount,"
    "address supplier,bytes32 decisionCommitment,bytes32 rfqCommitment,"
    "bytes32 bidBundleCommitment,uint64 decisionDeadline)"
)


def evaluate_private_payload(plaintext: bytes) -> bytes:
    """Evaluate decrypted private bids and return minimal public result as canonical JSON.

    The official FCC language adapter must ABI-pack these fields in the order documented
    by FCC_RESULT_ABI before returning them as ActionResult.Data. Raw losing bids and
    scores must never be copied into ActionResult.Data.
    """
    obj = json.loads(plaintext.decode("utf-8"))
    purchase_id = int(obj["purchase_id"])
    expected_bundle_commitment = str(obj["bid_bundle_commitment"])
    bids_raw = obj["bids"]
    policy_raw = obj["policy"]
    context = obj.get("purchase_context", {})

    actual_bundle_commitment = commitment(bids_raw)
    if actual_bundle_commitment != expected_bundle_commitment:
        raise ValueError("bid bundle commitment mismatch")

    bids = [Bid(**bid) for bid in bids_raw]
    policy = Policy(**policy_raw)
    decision = score_bids(bids, policy)

    public_result = {
        "version": FCC_RESULT_VERSION,
        "purchase_id": purchase_id,
        "winning_supplier_wallet": decision.supplier_wallet,
        "decision_commitment": decision.decision_commitment,
        "policy_commitment": decision.policy_commitment,
        "bid_bundle_commitment": expected_bundle_commitment,
        "engine_version": decision.engine_version,
        "result_abi": FCC_RESULT_ABI,
    }
    # Production payloads bind the TEE output to the exact escrow context. Keeping this
    # optional preserves a tiny pure-computation test surface while the Coston2 adapter
    # MUST require all fields before it ABI-packs ActionResult.Data.
    if context:
        required = {
            "contract_addr", "buyer", "token", "amount", "rfq_commitment", "decision_deadline"
        }
        missing = sorted(required - context.keys())
        if missing:
            raise ValueError(f"purchase context missing fields: {missing}")
        public_result["purchase_context"] = context
    return canonical_json(public_result).encode("utf-8")


def build_private_payload(
    purchase_id: int,
    bids: list[Bid],
    policy: Policy,
    purchase_context: dict | None = None,
) -> bytes:
    bids_raw = [asdict(b) for b in bids]
    payload = {
        "purchase_id": purchase_id,
        "bid_bundle_commitment": commitment(bids_raw),
        "bids": bids_raw,
        "policy": asdict(policy),
    }
    if purchase_context:
        payload["purchase_context"] = purchase_context
    return canonical_json(payload).encode("utf-8")
