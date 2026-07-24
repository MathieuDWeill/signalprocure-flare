"""SignalProcure handlers for Flare's official Python FCC scaffold.

The official scaffold owns DataFixed parsing, ActionResult construction, signing,
proxy submission and TEE registration. This module only adapts SignalProcure's
private procurement computation to the scaffold handler signature:

    handler(originalMessageHex) -> (dataHex | None, status, error | None)
"""
from __future__ import annotations

import json
from typing import Optional

from eth_abi import encode

from fcc_extension.handler_core import evaluate_private_payload

OP_TYPE_PROCUREMENT = "PROCUREMENT"
OP_COMMAND_EVALUATE = "EVALUATE_BIDS"


def handle_procurement_evaluate(msg: str) -> tuple[Optional[str], int, Optional[str]]:
    if not msg:
        return None, 0, "originalMessage is empty"
    try:
        plaintext = bytes.fromhex(msg.removeprefix("0x"))
        public_result = json.loads(evaluate_private_payload(plaintext).decode("utf-8"))
        data = encode_action_result_data(public_result)
    except Exception as exc:
        return None, 0, str(exc)
    return "0x" + data.hex(), 1, None


def encode_action_result_data(public_result: dict) -> bytes:
    context = public_result.get("purchase_context")
    if not context:
        raise ValueError("purchase_context is required for FCC ActionResult.Data")

    required = {
        "contract_addr",
        "buyer",
        "token",
        "amount",
        "rfq_commitment",
        "decision_deadline",
    }
    missing = sorted(required - context.keys())
    if missing:
        raise ValueError(f"purchase context missing fields: {missing}")

    return encode(
        [
            "uint256",
            "address",
            "address",
            "address",
            "uint256",
            "address",
            "bytes32",
            "bytes32",
            "bytes32",
            "uint64",
        ],
        [
            int(public_result["purchase_id"]),
            context["contract_addr"],
            context["buyer"],
            context["token"],
            int(context["amount"]),
            public_result["winning_supplier_wallet"],
            _bytes32(public_result["decision_commitment"], "decision_commitment"),
            _bytes32(context["rfq_commitment"], "rfq_commitment"),
            _bytes32(public_result["bid_bundle_commitment"], "bid_bundle_commitment"),
            int(context["decision_deadline"]),
        ],
    )


def _bytes32(value: str, label: str) -> bytes:
    raw = bytes.fromhex(value.removeprefix("0x"))
    if len(raw) != 32:
        raise ValueError(f"{label} must be bytes32")
    return raw
