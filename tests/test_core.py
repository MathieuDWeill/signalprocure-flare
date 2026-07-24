import pytest
from app.core import Bid, Policy, commitment, demo_payload, score_bids


def test_commitment_is_deterministic():
    assert commitment({"b": 2, "a": 1}) == commitment({"a": 1, "b": 2})


def test_demo_has_winner():
    d = demo_payload()
    assert d["decision"]["supplier_id"] in {"Atlas Components", "Nova Industrial", "Helios Supply"}
    assert d["decision"]["savings_vs_budget"] > 0


def test_policy_gate_rejects_all():
    bids = [Bid("A", 100, 10, 30, 50, 10, "0x" + "1" * 40)]
    policy = Policy(max_total=100, max_lead_time_days=10, min_quality_score=90)
    with pytest.raises(ValueError):
        score_bids(bids, policy)
