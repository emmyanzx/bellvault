# BellVault — Stellar Protocol 30 ("Bell") Muxed Escrow & Post-Quantum Release

**Stellar Hacks: Full Orbit (Dec 2026)** · Built with **Soroban SDK 30.1.0**, **Stellar CLI 30.1.0**, **Next.js 16**, and **`@noble/post-quantum`**.

> One deployed Soroban contract. Infinite **CAP-84 `W...` muxed invoice addresses**. Native **CAP-87 NIST ML-DSA-44 post-quantum verification** for high-value treasury releases.

---

## Live Stellar Testnet Verification

| Item | Value |
| :--- | :--- |
| **Network** | Stellar Testnet (Protocol 30 "Bell" — `Test SDF Network ; September 2015`) |
| **Contract ID** | `CDERLZBMYIWXTHDTOXDRSWLD4CHNHTN56N7DTA5HYNQDKGSF7Y7NWLCD` |
| **Stellar Lab** | https://lab.stellar.org/r/testnet/contract/CDERLZBMYIWXTHDTOXDRSWLD4CHNHTN56N7DTA5HYNQDKGSF7Y7NWLCD |
| **WASM Hash** | `5029c5b2244e80a7e8c1d45b3eb42fac9d8afc13eae1bd215ca02e90439eb13a` (`13,583 bytes` optimized) |
| **Native XLM SAC** | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |
| **PQ Threshold** | `50 XLM` (`500000000` stroops) |
| **PQ Algorithm** | FIPS 204 **ML-DSA-44** (`1,312`-byte public key, `2,420`-byte signature, context `BELLVAULT_V1`) |

### Verified On-Chain Transactions (Stellar Expert Testnet)

| Step | Invoice / Details | Tx Hash |
| :--- | :--- | :--- |
| **Upload WASM** | `bellvault.wasm` (`13.3 KB`) | `319c8638825eccf3b24ba36edcce3fb48a51e4a43da474904bd1a9b9f4c418e0` |
| **Deploy Contract** | `CDERL...WLCD` | `6b0437346aefe8cca99682b714a5b4de1ce014fbd4eefa4a488e676a15d628ad` |
| **Init Vault** | Ed25519 admin + `50 XLM` threshold + ML-DSA-44 pubkey | `e69e0e147eb3e570200c244355a1adb2ba44b91c84c00c3508780958b176aa90` |
| **Invoice `#10001` (Standard)** | `15 XLM` · `WDERL...H3AU` · Released (Ed25519) | `0063cad4387f3ef84183bca5c975da1e16a949c3aca2e630e44865399edfa65b` |
| **Invoice `#10002` (PQ Tier)** | `120 XLM` · `WDERL...KKTU` · **Ed25519 blocked** → **Released via `ml_dsa_44_verify`** | `81c7e4dc22f7755278463b4fca6d39055284da6a4882cdcfcdd69a11a77778ed` |
| **Invoice `#10003` (Open)** | `75 XLM` · `WDERL...O2CU` · Open (awaiting deposit) | `cb41de1e8f2283e967d5c12bd0e7dc36b73891646d40e62f8744f5c49a57d1df` |

---

## Judge Independent CLI Verification

```bash
# Inspect live config (admin, threshold, 1,312-byte ML-DSA-44 pubkey, nonce)
stellar contract invoke --id CDERLZBMYIWXTHDTOXDRSWLD4CHNHTN56N7DTA5HYNQDKGSF7Y7NWLCD --network testnet -- get_config

# Inspect aggregate stats (total_invoices, funded_count, released_count, pq_released_count)
stellar contract invoke --id CDERLZBMYIWXTHDTOXDRSWLD4CHNHTN56N7DTA5HYNQDKGSF7Y7NWLCD --network testnet -- get_stats

# Inspect invoice #10002 (confirm released_with_pq: true)
stellar contract invoke --id CDERLZBMYIWXTHDTOXDRSWLD4CHNHTN56N7DTA5HYNQDKGSF7Y7NWLCD --network testnet -- get_invoice --mux_id 10002
```

---

## Architecture

- **`contracts/bellvault/src/lib.rs`** — Soroban v30.1.0 smart contract:
  - `init`, `create_invoice`, `fund_invoice`, `release_standard`, `release_pq`, `refund_invoice`, `build_release_message`, `build_refund_message`, `get_config`, `get_invoice`, `get_stats`
  - **CAP-84 (`W...` muxed contract addresses):** monotonic 64-bit `mux_id` (`10001+`) per invoice, eliminating per-customer contract deployments
  - **CAP-87 (`ml_dsa_44_verify`):** domain-separated canonical payload (`BELLVAULT:REL:V1:` + contract ID + `mux_id` + `amount` + `memo_hash` + `nonce`) verified natively in Soroban host with monotonic nonce replay protection
- **`web/`** — Next.js 16 + TypeScript + Tailwind v4 web dashboard:
  - Live verified Testnet escrow ledger with Stellar Expert proof links
  - Deterministic CAP-84 `W...` address & QR deposit router (`@stellar/stellar-sdk 17.5.0`)
  - Interactive browser-side FIPS 204 ML-DSA-44 keygen, signing & tamper-detection playground (`@noble/post-quantum 0.8.1`)

---

## Run Locally

```bash
# 1. Build the Soroban contract (requires Stellar CLI v30+)
stellar contract build

# 2. Run the web app
cd web
npm install
npm run dev
```

*(Note: Test-only ML-DSA-44 secret keys used for the Testnet demo script are stored under `web/scripts/.secrets/` and excluded via `.gitignore`.)*
