import json
from app.core import Bid, Policy
from fcc_extension.handler_core import build_private_payload, evaluate_private_payload


def test_private_handler_reveals_only_winner_and_commitments():
    bids = [
        Bid("A", 10, 10, 7, 95, 5, "0x" + "1" * 40),
        Bid("B", 11, 10, 5, 98, 3, "0x" + "2" * 40),
    ]
    policy = Policy(max_total=120, max_lead_time_days=10, min_quality_score=90)
    result = json.loads(evaluate_private_payload(build_private_payload(7, bids, policy)))
    assert result["purchase_id"] == 7
    assert "winning_supplier_wallet" in result
    text = json.dumps(result)
    assert '"supplier_id": "A"' not in text
    assert '"unit_price"' not in text


def test_private_handler_binds_purchase_context_without_leaking_bids():
    bids = [Bid("A", 10, 10, 7, 95, 5, "0x" + "1" * 40)]
    policy = Policy(max_total=120, max_lead_time_days=10, min_quality_score=90)
    context = {
        "contract_addr": "0x" + "a" * 40,
        "buyer": "0x" + "b" * 40,
        "token": "0x" + "c" * 40,
        "amount": 100000,
        "rfq_commitment": "0x" + "d" * 64,
        "decision_deadline": 2000000000,
    }
    result = json.loads(evaluate_private_payload(build_private_payload(9, bids, policy, context)))
    assert result["purchase_context"] == context
    assert "unit_price" not in json.dumps(result)
    assert "result_abi" in result
