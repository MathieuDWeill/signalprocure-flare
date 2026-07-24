"""FCC adapter boundary.

This file deliberately keeps Flare Confidential Compute integration isolated from core business logic.
The official FCC interfaces are still marked as in-development in Flare's current docs. Codex should wire
this adapter to the current Coston2 TeeExtensionRegistry/TeeMachineRegistry addresses and ECIES flow.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class FccInstruction:
    op_type: str
    op_command: str
    encrypted_payload_hex: str


class FccAdapter:
    def build_private_evaluation_instruction(self, encrypted_payload_hex: str) -> FccInstruction:
        if not encrypted_payload_hex.startswith("0x"):
            raise ValueError("encrypted payload must be hex prefixed")
        return FccInstruction(
            op_type="PROCUREMENT",
            op_command="EVALUATE_BIDS",
            encrypted_payload_hex=encrypted_payload_hex,
        )

    def relay_contract_payload(self, purchase_id: int, supplier: str, decision_commitment: str, signature: str) -> dict:
        return {
            "purchase_id": purchase_id,
            "supplier": supplier,
            "decision_commitment": decision_commitment,
            "signature": signature,
        }
