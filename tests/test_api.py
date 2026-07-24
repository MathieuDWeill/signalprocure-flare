from fastapi.testclient import TestClient
from app.api import app

client = TestClient(app)


def test_health():
    assert client.get("/health").json()["ok"] is True


def test_demo():
    r = client.get("/demo")
    assert r.status_code == 200
    body = r.json()
    assert body["rfq"]["id"] == "RFQ-0042"
    assert body["decision"]["policy_commitment"].startswith("0x")
    assert len(body["decision"]["audit_trace"]) == 3


def test_evidence_does_not_fake_deployment():
    r = client.get("/evidence")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] in {"local_only", "coston2_deployed", "coston2_e2e_verified"}
    if body["status"] == "local_only":
        assert body["deployment"] is None
    assert "local_e2e" in body
