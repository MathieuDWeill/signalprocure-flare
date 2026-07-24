import json
from eth_abi import decode
from app.core import Bid, Policy
from fcc_extension.handler_core import build_private_payload, evaluate_private_payload
from fcc_extension.official_handlers import handle_procurement_evaluate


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


def test_official_scaffold_handler_returns_contract_action_result_data():
    bids = [
        Bid("A", 10, 10, 7, 95, 5, "0x" + "1" * 40),
        Bid("B", 11, 10, 5, 98, 3, "0x" + "2" * 40),
    ]
    policy = Policy(max_total=120, max_lead_time_days=10, min_quality_score=90)
    context = {
        "contract_addr": "0x" + "a" * 40,
        "buyer": "0x" + "b" * 40,
        "token": "0x" + "c" * 40,
        "amount": 100000,
        "rfq_commitment": "0x" + "d" * 64,
        "decision_deadline": 2000000000,
    }
    payload = build_private_payload(9, bids, policy, context).hex()
    data_hex, status, err = handle_procurement_evaluate("0x" + payload)
    assert status == 1
    assert err is None
    decoded = decode(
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
        bytes.fromhex(data_hex.removeprefix("0x")),
    )
    assert decoded[0] == 9
    assert decoded[1] == context["contract_addr"]
    assert decoded[2] == context["buyer"]
    assert decoded[3] == context["token"]
    assert decoded[4] == context["amount"]
    assert decoded[5] in {bid.supplier_wallet for bid in bids}
    assert decoded[9] == context["decision_deadline"]
    assert "unit_price" not in data_hex
