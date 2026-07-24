from __future__ import annotations

import os
import requests
import streamlit as st

st.set_page_config(page_title="SignalProcure", page_icon="◈", layout="wide")
API = os.getenv("STREAMLIT_API_URL", "http://127.0.0.1:8000")

st.markdown("""
<style>
.stApp { background: #f4f7f4; color: #1b1d1a; }
.block-container { max-width: 1180px; padding-top: 2rem; padding-bottom: 4rem; }
.hero { padding: 28px; border: 1px solid #243126; background: #fffef8; box-shadow: 6px 6px 0 #243126; margin-bottom: 20px; }
.kicker { letter-spacing: .12em; font-weight: 800; font-size: .78rem; }
.big { font-size: 2.8rem; line-height: 1; font-weight: 900; }
.flow { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; margin: 12px 0 24px; }
.step { border: 1px solid #243126; background: #ffffff; padding: 10px; min-height: 72px; font-size: .86rem; font-weight: 750; }
.card { padding: 16px; border: 1px solid #243126; background: white; min-height: 154px; }
.private { font-size: .72rem; font-weight: 850; border: 1px solid #111; padding: 3px 7px; display: inline-block; background: #e9f5ff; }
.badge { font-size: .75rem; font-weight: 850; border: 1px solid #243126; padding: 3px 8px; display: inline-block; background: #e9f1dc; }
.ok { font-weight: 900; }
.hash { font-family: monospace; font-size: .78rem; overflow-wrap: anywhere; }
@media (max-width: 900px) { .flow { grid-template-columns: repeat(2, minmax(0, 1fr)); } .big { font-size: 2.1rem; } }
</style>
""", unsafe_allow_html=True)

st.markdown(
    '<div class="hero"><div class="kicker">PRIVATE PROCUREMENT</div>'
    '<div class="big">SignalProcure</div>'
    '<p>Confidential supplier competition on Flare.</p></div>',
    unsafe_allow_html=True,
)

try:
    data = requests.get(f"{API}/demo", timeout=3).json()
    evidence = requests.get(f"{API}/evidence", timeout=3).json()
except Exception:
    st.error("API unavailable. Run: uvicorn app.api:app --reload")
    st.stop()

rfq = data["rfq"]
network_label = "COSTON2" if evidence["status"] in {"coston2_deployed", "coston2_e2e_verified"} else "LOCAL"
fcc_label = "SIMULATED/LOCAL" if evidence["status"] == "local_only" else "SEE ARTIFACTS"
st.markdown(
    '<div class="flow">'
    '<div class="step">1. Procurement request</div>'
    '<div class="step">2. Private bids received</div>'
    '<div class="step">3. Confidential evaluation</div>'
    '<div class="step">4. Supplier selected</div>'
    '<div class="step">5. FTestXRP / FXRP settlement</div>'
    '<div class="step">6. Verifiable evidence</div>'
    '</div>',
    unsafe_allow_html=True,
)
cols = st.columns(5)
cols[0].metric("RFQ", rfq["id"])
cols[1].metric("Buyer", rfq["buyer"])
cols[2].metric("Quantity", f'{rfq["quantity"]:,}')
cols[3].metric("Budget", f'€{rfq["budget_eur"]:,.0f}')
cols[4].metric("Network", network_label)

private_tab, decision_tab, settlement_tab, evidence_tab = st.tabs([
    "1 · Private bids", "2 · Confidential decision", "3 · Settlement", "4 · Judge evidence"
])

with private_tab:
    st.caption("Synthetic demo suppliers. In the FCC path, raw commercial terms are encrypted for the TEE and only commitments/results are published.")
    for col, bid in zip(st.columns(3), data["bids"]):
        with col:
            st.markdown('<div class="card">', unsafe_allow_html=True)
            st.markdown('<span class="private">PRIVATE INPUT</span>', unsafe_allow_html=True)
            st.markdown(f'### {bid["supplier_id"]}')
            st.write(f'**€{bid["total_price"]:,.0f}** total · {bid["lead_time_days"]} days')
            st.write(f'Quality {bid["quality_score"]}/100 · Risk {bid["risk_score"]}/100')
            st.markdown('</div>', unsafe_allow_html=True)
    st.markdown("**Public RFQ commitment**")
    st.code(data["rfq_commitment"], language=None)
    st.markdown("**Encrypted-bundle commitment (demo equivalent)**")
    st.code(data["bid_bundle_commitment"], language=None)

with decision_tab:
    st.write("The deterministic policy engine is designed to run inside the Flare Confidential Compute extension.")
    if st.button("Run private supplier evaluation", type="primary", use_container_width=True):
        st.session_state["show_decision"] = True
    if st.session_state.get("show_decision"):
        decision = data["decision"]
        st.success(f'WINNER · {decision["supplier_id"]}')
        a, b, c = st.columns(3)
        a.metric("Award value", f'€{decision["total_price"]:,.0f}')
        b.metric("Budget headroom", f'€{decision["savings_vs_budget"]:,.0f}')
        c.metric("Decision score", f'{decision["score"]:.3f}')
        st.write(decision["explanation"])
        st.markdown("**Policy commitment**")
        st.code(decision["policy_commitment"], language=None)
        st.markdown("**Decision commitment**")
        st.code(decision["decision_commitment"], language=None)
        with st.expander("Deterministic audit trace"):
            st.json(decision["audit_trace"])

with settlement_tab:
    st.markdown("""
    <div class="card">
    <span class="private">ON-CHAIN</span>
    <h3>FTestXRP / FXRP-compatible escrow → winning supplier</h3>
    <p>The escrow binds buyer, token, amount, RFQ commitment, encrypted-bundle commitment and deadline into the TEE-signed digest before settlement.</p>
    <p class="ok">✓ FlareContractRegistry &nbsp; ✓ FTSOv2 XRP/USD &nbsp; ✓ FCC decision signature &nbsp; ✓ FAssets-compatible ERC-20 settlement</p>
    </div>
    """, unsafe_allow_html=True)
    if evidence["status"] == "coston2_e2e_verified":
        st.success("Coston2 end-to-end artifact detected")
        st.json(evidence["coston2_e2e"])
    elif evidence["deployment"]:
        d = evidence["deployment"]
        st.info("Coston2 deployment artifact detected; no Coston2 settlement E2E artifact is present yet.")
        st.json(d)
    else:
        st.warning("LOCAL DEMO ONLY — no Coston2 deployment is claimed yet. Codex must deploy and generate artifacts/deployment.json.")
    if evidence["local_e2e"]:
        st.caption("Local Hardhat cryptographic E2E is available, but it is not FCC or Coston2 evidence.")

with evidence_tab:
    st.markdown("### Integrity-first judge panel")
    st.write(evidence["integrity"])
    st.markdown(f'<span class="badge">{network_label}</span> <span class="badge">FCC MODE: {fcc_label}</span>', unsafe_allow_html=True)
    st.json({
        "rfq_commitment": data["rfq_commitment"],
        "bid_bundle_commitment": data["bid_bundle_commitment"],
        "policy_commitment": data["decision"]["policy_commitment"],
        "decision_commitment": data["decision"]["decision_commitment"],
        "engine_version": data["decision"]["engine_version"],
        "deployment_status": evidence["status"],
        "deployment": evidence["deployment"],
        "coston2_e2e": evidence["coston2_e2e"],
        "local_e2e": evidence["local_e2e"],
    })
    st.caption("SignalProcure never labels simulated/local output as FCC or Coston2 evidence.")
