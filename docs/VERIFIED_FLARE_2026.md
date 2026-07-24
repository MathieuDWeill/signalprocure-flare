# Verified Flare integration facts — checked 24 July 2026

Re-check immediately before final submission because FCC is evolving.

## FlareContractRegistry
Official docs recommend resolving enshrined protocol contract addresses dynamically through `FlareContractRegistry`. Registry address across Flare networks:

`0xaD67FE66660Fb8dFE9d6b1b4240d8650e30F6019`

Source: https://dev.flare.network/network/guides/flare-contracts-registry

## FTestXRP on Coston2
Official FAssets reference currently lists Coston2 FTestXRP:

`0x0b6A3645c240605887a5532109323A3E12273dc7`

Source: https://dev.flare.network/fassets/reference

## FTSOv2
`FtsoV2Interface` is described as an LTS interface. SignalProcure uses `getFeedByIdInWei(bytes21)` and resolves `FtsoV2` through the contract registry.

XRP/USD feed ID used by current Flare examples:

`0x015852502f55534400000000000000000000000000`

Sources:
- https://dev.flare.network/ftso/solidity-reference/FtsoV2Interface
- https://dev.flare.network/fassets/developer-guides/fassets-settings-node

## FCC
Current FCC guides describe an extension stack with extension handler + ext-proxy + Redis and a Coston2 workflow. The documented local simulated mode runs a simulated TEE against the real Coston2 chain (`SIMULATED_TEE=true`, `LOCAL_MODE=false`). The guides state that the TeeExtensionRegistry/TeeMachineRegistry address wiring is temporary while FCC remains in development.

Sources:
- https://dev.flare.network/fcc/guides/sign-extension
- https://dev.flare.network/fcc/guides/weather-insurance-extension
