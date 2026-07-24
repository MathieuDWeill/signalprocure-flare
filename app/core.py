from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass
from typing import Iterable

ENGINE_VERSION = "signalprocure-policy-v2"


@dataclass(frozen=True)
class Bid:
    supplier_id: str
    unit_price: float
    quantity: int
    lead_time_days: int
    quality_score: float
    risk_score: float
    supplier_wallet: str

    @property
    def total_price(self) -> float:
        return round(self.unit_price * self.quantity, 2)


@dataclass(frozen=True)
class Policy:
    max_total: float
    max_lead_time_days: int
    min_quality_score: float
    price_weight: float = 0.55
    quality_weight: float = 0.25
    delivery_weight: float = 0.15
    risk_weight: float = 0.05


@dataclass(frozen=True)
class ScoredBid:
    supplier_id: str
    eligible: bool
    score: float | None
    reasons: tuple[str, ...]


@dataclass(frozen=True)
class Decision:
    supplier_id: str
    supplier_wallet: str
    total_price: float
    score: float
    savings_vs_budget: float
    explanation: str
    decision_commitment: str
    policy_commitment: str
    engine_version: str
    audit_trace: tuple[ScoredBid, ...]


def canonical_json(value: object) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def commitment(value: object) -> str:
    return "0x" + hashlib.sha256(canonical_json(value).encode()).hexdigest()


def _validate_policy(policy: Policy) -> None:
    weights = [policy.price_weight, policy.quality_weight, policy.delivery_weight, policy.risk_weight]
    if any(w < 0 for w in weights):
        raise ValueError("Policy weights must be non-negative")
    if abs(sum(weights) - 1.0) > 1e-9:
        raise ValueError("Policy weights must sum to 1")
    if policy.max_total <= 0 or policy.max_lead_time_days <= 0:
        raise ValueError("Policy limits must be positive")


def score_bids(bids: Iterable[Bid], policy: Policy) -> Decision:
    _validate_policy(policy)
    bid_list = list(bids)
    if not bid_list:
        raise ValueError("At least one bid is required")

    eligible: list[Bid] = []
    trace: list[ScoredBid] = []
    for bid in bid_list:
        reasons: list[str] = []
        if bid.total_price > policy.max_total:
            reasons.append("above_budget")
        if bid.lead_time_days > policy.max_lead_time_days:
            reasons.append("lead_time_exceeded")
        if bid.quality_score < policy.min_quality_score:
            reasons.append("quality_below_threshold")
        if not 0 <= bid.risk_score <= 100 or not 0 <= bid.quality_score <= 100:
            reasons.append("invalid_score_range")
        if reasons:
            trace.append(ScoredBid(bid.supplier_id, False, None, tuple(reasons)))
        else:
            eligible.append(bid)

    if not eligible:
        raise ValueError("No supplier satisfies the procurement policy")

    ranked: list[tuple[float, Bid]] = []
    scored_by_supplier: dict[str, float] = {}
    for bid in eligible:
        # Normalize to explicit policy ceilings rather than to competing bids. This keeps the score
        # stable if a losing supplier is added/removed and makes the policy independently reproducible.
        price_component = max(0.0, 1 - (bid.total_price / policy.max_total))
        delivery_component = max(0.0, 1 - (bid.lead_time_days / policy.max_lead_time_days))
        quality_component = bid.quality_score / 100
        risk_component = 1 - (bid.risk_score / 100)
        score = (
            price_component * policy.price_weight
            + quality_component * policy.quality_weight
            + delivery_component * policy.delivery_weight
            + risk_component * policy.risk_weight
        )
        score = round(score, 6)
        ranked.append((score, bid))
        scored_by_supplier[bid.supplier_id] = score

    for bid in eligible:
        trace.append(ScoredBid(bid.supplier_id, True, scored_by_supplier[bid.supplier_id], tuple()))

    score, winner = max(ranked, key=lambda x: (x[0], -x[1].total_price, x[1].supplier_id))
    savings = round(policy.max_total - winner.total_price, 2)
    policy_commitment = commitment({"engine_version": ENGINE_VERSION, "policy": asdict(policy)})
    proof_payload = {
        "engine_version": ENGINE_VERSION,
        "winner": winner.supplier_id,
        "wallet": winner.supplier_wallet,
        "total": winner.total_price,
        "score": score,
        "policy_commitment": policy_commitment,
    }
    return Decision(
        supplier_id=winner.supplier_id,
        supplier_wallet=winner.supplier_wallet,
        total_price=winner.total_price,
        score=score,
        savings_vs_budget=savings,
        explanation=(
            f"{winner.supplier_id} passes every mandatory gate and has the highest deterministic "
            f"weighted score ({score:.3f}). Total cost €{winner.total_price:,.2f}; "
            f"budget headroom €{savings:,.2f}."
        ),
        decision_commitment=commitment(proof_payload),
        policy_commitment=policy_commitment,
        engine_version=ENGINE_VERSION,
        audit_trace=tuple(trace),
    )


def demo_payload() -> dict:
    bids = [
        Bid("Atlas Components", 10.80, 1600, 14, 94, 8, "0x1111111111111111111111111111111111111111"),
        Bid("Nova Industrial", 10.35, 1600, 18, 92, 10, "0x2222222222222222222222222222222222222222"),
        Bid("Helios Supply", 11.10, 1600, 10, 97, 7, "0x3333333333333333333333333333333333333333"),
    ]
    policy = Policy(max_total=18_400, max_lead_time_days=21, min_quality_score=90)
    rfq = {
        "id": "RFQ-0042",
        "item": "Precision actuator housing",
        "quantity": 1600,
        "budget_eur": 18_400,
        "buyer": "Asterion Robotics",
        "incoterm": "DAP Niort",
    }
    decision = score_bids(bids, policy)
    return {
        "rfq": rfq,
        "policy": asdict(policy),
        "bids": [asdict(b) | {"total_price": b.total_price} for b in bids],
        "rfq_commitment": commitment(rfq),
        "bid_bundle_commitment": commitment([asdict(b) for b in bids]),
        "decision": asdict(decision),
    }
