# BellVault — Stellar Protocol 30 ("Bell") Muxed Escrow & Post-Quantum Treasury

**Stellar Hacks: Full Orbit (Dec 2026)** · Built with **Soroban SDK 30.1.0**, **Stellar CLI 30.1.0**, **Next.js 16**, **`@stellar/stellar-sdk 17.5.0`**, and **`@noble/post-quantum 0.8.1`**.

> One Soroban contract. Infinite **CAP-84 `W...`** invoice deposit addresses. Native **CAP-87 NIST ML-DSA-44** post-quantum release, refund, policy, and key-rotation verification on Stellar Testnet.

---

## Live Demo & Stellar Testnet Deployment (v2)

| Item | Verified Value |
| :--- | :--- |
| **Live Web App (Vercel)** | https://bellvault-psi.vercel.app (`/vault` for live interactive Testnet sandbox) |
| **Network** | Stellar Testnet (Protocol 30 "Bell" — `Test SDF Network ; September 2015`) |
| **Contract ID** | `CDC7HTTN4SRHUJ7JS4ZJQRTT2EXWP6EAOZSP34FQUDXUEXGKEGVUA6B7` |
| **Stellar Lab** | https://lab.stellar.org/r/testnet/contract/CDC7HTTN4SRHUJ7JS4ZJQRTT2EXWP6EAOZSP34FQUDXUEXGKEGVUA6B7 |
| **WASM Hash** | `9dde30dc345673316c4549a1b4bd7275ec849e4b63d0bbe214a7af6c6a90397e` (`23,704 bytes` optimized, 0 warnings) |
| **Native XLM SAC** | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` *(PQ >= 50 XLM, 24h Ed25519 cap 80 XLM)* |
| **Testnet USDC SAC** | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` *(PQ >= 200 USDC, 24h Ed25519 cap 500 USDC)* |
| **PQ Algorithm** | FIPS 204 **ML-DSA-44 (CAP-87)** · `1,312`-byte public key · `2,420`-byte signature · context `BELLVAULT_V2` |

### Verified On-Chain Transactions (Stellar Expert Testnet)

| Step | Proof / Details | Transaction Hash |
| :--- | :--- | :--- |
| **Upload WASM** | `bellvault.wasm` (`23.7 KB`, 19 exported functions) | `ccbd96cae395dc29882295e41c8500da8342a4ef2608db589d2ffc9a2177522b` |
| **Deploy Contract** | `CDC7HTTN...A6B7` | `b5ffaf565f3ccfff7548c7ac791a3342b6229b39f0a2bfa650350a60a328c081` |
| **Init Vault** | Ed25519 admin + ML-DSA-44 pubkey + XLM policy | `1a3367065f3010760aa821dd1f15b577c4af75a880507482698adab208eadab5` |
| **Add USDC Policy (PQ)** | ML-DSA-44 signed `set_token_policy` for Testnet USDC | `c33a44d25c9c9944ac6597c356f4245d6909a9a1ae3ad72233b5b20fc8c4f8b1` |
| **CAP-84 Deposit (`#10001`)** | `20 XLM` via `fund_invoice(to: W..., payer)` (emits `to_muxed_id=10001`) | `c61cf3ca2ea875b85e60447909855e1ca1e3c8e512359d59e1910de8b14f3fd9` |
| **Standard Release (`#10001`)** | `20 XLM` released via Ed25519 tier (`< 50 XLM`, within 24h cap) | `c08e8a0df89840bd8a5349606670e7d08a0e85c9e68fb9dd659a68eb33ec53f2` |
| **CAP-84 Deposit (`#10002`)** | `120 XLM` via `fund_invoice(to: W..., payer)` (emits `to_muxed_id=10002`) | `a0a9722a095a4045f3505dd4a27b28946562f673c87c1f733fa18e40e131297a` |
| **Post-Quantum Release (`#10002`)** | **Ed25519 blocked** → released via `ml_dsa_44_verify` (`2,420B` sig) | `268dfa96b28ba768bbc9842f80a19cbe3d7ad1034498a5159da979f4600509ad` |
| **Live Demo Funded (`#10004`)** | `65 XLM` funded via `W...` — ready for live testing in `/vault` | `a4ab29b4c19cd0039663e931a2efc95ee8924bd4a045fbda10bc7e37c4ff59e3` |

---

## Security Model & Honest Boundaries

1. **Canonical CAP-84 Deposit Path & Surplus Recovery:**
   - Depositing via `fund_invoice(to: MuxedAddress, payer: Address)` validates `to.address() == current_contract_address()`, extracts `mux_id = to.id()`, credits the invoice on-chain, and passes `&to` directly to `TokenClient::transfer` so the token emits `to_muxed_id: Some(mux_id)`.
   - Plain wallet sends directly to a `W...` address bypass `fund_invoice` and do not auto-credit an invoice. BellVault tracks exact `EscrowedBalance(token)` liability and exposes a PQ-signed `sweep_surplus(token, recipient, amount, pq_signature)` strictly bounded to `token.balance(self) - escrowed_balance(token)` so accidental direct sends are recoverable while escrowed client funds remain untouchable.
2. **No Ed25519 Downgrade or Splitting Bypass:**
   - The Ed25519 admin cannot add or raise token thresholds/caps (`set_token_policy`, `rotate_pq_key`, and `sweep_surplus` strictly require ML-DSA-44 signatures).
   - Every Ed25519 release/refund counts against the token's rolling **24-hour `ed25519_window_cap`**. Repeated small payouts trip `VaultError::StandardWindowCapExceeded`, requiring ML-DSA-44 authorization.
3. **Per-Invoice Nonces & Network Binding:**
   - Each invoice tracks its own `nonce` (preventing concurrent collisions when multiple reviewers release different invoices simultaneously), while vault admin ops use a separate `admin_nonce`. Every canonical signed payload binds `env.ledger().network_id()`, contract address, target fields, and nonce.
4. **Honest Protocol Scope:**
   - **CAP-87 protects contract-level authorization** (`release_pq`, `refund_invoice`, `set_token_policy`, `rotate_pq_key`, `sweep_surplus`). Stellar network-level transaction envelopes (fee payer / submitter signatures) remain Ed25519.
   - The live web demo (`/vault`) uses a **Testnet-only sandbox signer** on the server so judges can execute real Stellar Testnet transactions without wallet setup; production treasuries keep ML-DSA-44 private keys offline or in dedicated signers.

---

## Independent Verification (Stellar CLI v30 & Rust Tests)

```bash
# 1. Build optimized WASM (requires Stellar CLI v30.0.0+)
stellar contract build

# 2. Run all 8 Rust unit tests (real FIPS 204 ml-dsa signing & Soroban host verification)
cargo test

# 3. Inspect live contract state on Stellar Testnet
stellar contract invoke --id CDC7HTTN4SRHUJ7JS4ZJQRTT2EXWP6EAOZSP34FQUDXUEXGKEGVUA6B7 --source <YOUR_TESTNET_IDENTITY> --network testnet -- get_stats
stellar contract invoke --id CDC7HTTN4SRHUJ7JS4ZJQRTT2EXWP6EAOZSP34FQUDXUEXGKEGVUA6B7 --source <YOUR_TESTNET_IDENTITY> --network testnet -- get_invoice --mux_id 10002
stellar contract invoke --id CDC7HTTN4SRHUJ7JS4ZJQRTT2EXWP6EAOZSP34FQUDXUEXGKEGVUA6B7 --source <YOUR_TESTNET_IDENTITY> --network testnet -- get_token_policy --token CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA
```

---

## Run the Web App Locally

```bash
cd web
npm install
# Read-only live Testnet RPC works out of the box with zero env vars.
# To enable live Testnet sandbox writes in /vault, copy .env.example to .env.local and fill in your Testnet keys.
npm run dev
```
