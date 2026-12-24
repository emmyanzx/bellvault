#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token::TokenClient,
    Address, Bytes, BytesN, Env, MuxedAddress,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidAmount = 3,
    InvalidPolicy = 4,
    UnsupportedToken = 5,
    InvoiceNotFound = 6,
    InvalidStatus = 7,
    WrongVaultAddress = 8,
    MissingMuxId = 9,
    RequiresPostQuantum = 10,
    StandardWindowCapExceeded = 11,
    ExceedsUncreditedSurplus = 12,
    InvalidContext = 13,
    ArithmeticOverflow = 14,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum InvoiceStatus {
    Open,
    Funded,
    Released,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultConfig {
    pub admin: Address,
    pub pq_pubkey: BytesN<1312>,
    pub pq_context: Bytes,
    pub admin_nonce: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TokenPolicy {
    pub token: Address,
    pub pq_threshold: i128,
    pub ed25519_window_cap: i128,
    pub window_start_sec: u64,
    pub window_spent: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invoice {
    pub mux_id: u64,
    pub client: Address,
    pub payee: Address,
    pub token: Address,
    pub amount: i128,
    pub memo_hash: BytesN<32>,
    pub status: InvoiceStatus,
    pub created_at_sec: u64,
    pub due_sec: u64,
    pub nonce: u64,
    pub requires_pq_at_creation: bool,
    pub released_with_pq: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultStats {
    pub total_invoices: u64,
    pub funded_count: u64,
    pub released_count: u64,
    pub pq_released_count: u64,
    pub refunded_count: u64,
    pub admin_nonce: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultInitialized {
    #[topic]
    pub admin: Address,
    pub default_token: Address,
    pub pq_threshold: i128,
    pub ed25519_window_cap: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TokenPolicyUpdated {
    #[topic]
    pub token: Address,
    pub pq_threshold: i128,
    pub ed25519_window_cap: i128,
    pub admin_nonce: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceCreated {
    #[topic]
    pub mux_id: u64,
    pub client: Address,
    pub payee: Address,
    pub token: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceFunded {
    #[topic]
    pub mux_id: u64,
    pub payer: Address,
    pub token: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceReleased {
    #[topic]
    pub mux_id: u64,
    pub payee: Address,
    pub token: Address,
    pub amount: i128,
    pub used_pq: bool,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceRefunded {
    #[topic]
    pub mux_id: u64,
    pub client: Address,
    pub token: Address,
    pub amount: i128,
    pub used_pq: bool,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PqKeyRotated {
    #[topic]
    pub admin_nonce: u64,
    pub new_pubkey_sha256: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SurplusSwept {
    #[topic]
    pub token: Address,
    pub recipient: Address,
    pub amount: i128,
    pub admin_nonce: u64,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Config,
    NextMuxId,
    Stats,
    TokenPolicy(Address),
    EscrowedBalance(Address),
    Invoice(u64),
}

const START_MUX_ID: u64 = 10_001;
const WINDOW_SECONDS: u64 = 86_400; // Rolling 24h cap against Ed25519 splitting
const TTL_THRESHOLD: u32 = 17_280; // ~1 day
const TTL_BUMP: u32 = 518_400; // ~30 days

#[contract]
pub struct BellVault;

fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_BUMP);
}

fn bump_persistent(env: &Env, key: &DataKey) {
    env.storage()
        .persistent()
        .extend_ttl(key, TTL_THRESHOLD, TTL_BUMP);
}

fn load_config(env: &Env) -> Result<VaultConfig, VaultError> {
    env.storage()
        .instance()
        .get(&DataKey::Config)
        .ok_or(VaultError::NotInitialized)
}

fn load_policy(env: &Env, token: &Address) -> Result<TokenPolicy, VaultError> {
    env.storage()
        .persistent()
        .get(&DataKey::TokenPolicy(token.clone()))
        .ok_or(VaultError::UnsupportedToken)
}

fn load_invoice(env: &Env, mux_id: u64) -> Result<Invoice, VaultError> {
    env.storage()
        .persistent()
        .get(&DataKey::Invoice(mux_id))
        .ok_or(VaultError::InvoiceNotFound)
}

fn load_stats(env: &Env) -> VaultStats {
    env.storage()
        .instance()
        .get(&DataKey::Stats)
        .unwrap_or(VaultStats {
            total_invoices: 0,
            funded_count: 0,
            released_count: 0,
            pq_released_count: 0,
            refunded_count: 0,
            admin_nonce: 0,
        })
}

fn load_escrowed(env: &Env, token: &Address) -> i128 {
    env.storage()
        .persistent()
        .get(&DataKey::EscrowedBalance(token.clone()))
        .unwrap_or(0)
}

fn save_escrowed(env: &Env, token: &Address, amount: i128) {
    let key = DataKey::EscrowedBalance(token.clone());
    env.storage().persistent().set(&key, &amount);
    bump_persistent(env, &key);
}

fn append_address_str(msg: &mut Bytes, addr: &Address) {
    let mut buf = [0u8; 56];
    let bytes = addr.to_string().to_bytes();
    let len = bytes.len().min(56) as usize;
    bytes.slice(0..len as u32).copy_into_slice(&mut buf[..len]);
    msg.extend_from_slice(&buf[..len]);
}

fn build_envelope_prefix(env: &Env, tag: &[u8]) -> Bytes {
    let mut msg = Bytes::new(env);
    msg.extend_from_slice(tag);
    msg.extend_from_slice(&env.ledger().network_id().to_array());
    append_address_str(&mut msg, &env.current_contract_address());
    msg
}

fn consume_standard_allowance(
    env: &Env,
    token: &Address,
    amount: i128,
) -> Result<(), VaultError> {
    let mut policy = load_policy(env, token)?;
    if amount >= policy.pq_threshold {
        return Err(VaultError::RequiresPostQuantum);
    }

    let now = env.ledger().timestamp();
    if now.saturating_sub(policy.window_start_sec) >= WINDOW_SECONDS {
        policy.window_start_sec = now;
        policy.window_spent = 0;
    }

    let new_spent = policy
        .window_spent
        .checked_add(amount)
        .ok_or(VaultError::ArithmeticOverflow)?;
    if new_spent > policy.ed25519_window_cap {
        return Err(VaultError::StandardWindowCapExceeded);
    }

    policy.window_spent = new_spent;
    let key = DataKey::TokenPolicy(token.clone());
    env.storage().persistent().set(&key, &policy);
    bump_persistent(env, &key);
    Ok(())
}

#[contractimpl]
impl BellVault {
    /// Initialize BellVault with Ed25519 admin, FIPS 204 ML-DSA-44 key (CAP-87), and an initial token policy.
    pub fn init(
        env: Env,
        admin: Address,
        pq_pubkey: BytesN<1312>,
        pq_context: Bytes,
        default_token: Address,
        pq_threshold: i128,
        ed25519_window_cap: i128,
    ) -> Result<(), VaultError> {
        if env.storage().instance().has(&DataKey::Config) {
            return Err(VaultError::AlreadyInitialized);
        }
        if pq_threshold <= 0 || ed25519_window_cap < pq_threshold {
            return Err(VaultError::InvalidPolicy);
        }
        if pq_context.len() > 255 {
            return Err(VaultError::InvalidContext);
        }

        let config = VaultConfig {
            admin: admin.clone(),
            pq_pubkey,
            pq_context,
            admin_nonce: 0,
        };
        env.storage().instance().set(&DataKey::Config, &config);
        env.storage()
            .instance()
            .set(&DataKey::NextMuxId, &START_MUX_ID);
        env.storage().instance().set(
            &DataKey::Stats,
            &VaultStats {
                total_invoices: 0,
                funded_count: 0,
                released_count: 0,
                pq_released_count: 0,
                refunded_count: 0,
                admin_nonce: 0,
            },
        );
        bump_instance(&env);

        let policy = TokenPolicy {
            token: default_token.clone(),
            pq_threshold,
            ed25519_window_cap,
            window_start_sec: env.ledger().timestamp(),
            window_spent: 0,
        };
        let pkey = DataKey::TokenPolicy(default_token.clone());
        env.storage().persistent().set(&pkey, &policy);
        bump_persistent(&env, &pkey);
        save_escrowed(&env, &default_token, 0);

        VaultInitialized {
            admin,
            default_token,
            pq_threshold,
            ed25519_window_cap,
        }
        .publish(&env);
        Ok(())
    }

    /// Add or update a token policy (e.g. USDC or XLM). Strictly ML-DSA-44 PQ-signed so Ed25519 compromise cannot downgrade thresholds.
    pub fn set_token_policy(
        env: Env,
        token: Address,
        pq_threshold: i128,
        ed25519_window_cap: i128,
        pq_signature: BytesN<2420>,
    ) -> Result<(), VaultError> {
        let mut config = load_config(&env)?;
        if pq_threshold <= 0 || ed25519_window_cap < pq_threshold {
            return Err(VaultError::InvalidPolicy);
        }

        let payload = Self::build_policy_message(
            env.clone(),
            token.clone(),
            pq_threshold,
            ed25519_window_cap,
        )?;
        env.crypto().ml_dsa_44_verify(
            &config.pq_pubkey,
            &payload,
            &pq_signature,
            &config.pq_context,
        );

        config.admin_nonce += 1;
        env.storage().instance().set(&DataKey::Config, &config);

        let existing: Option<TokenPolicy> = env
            .storage()
            .persistent()
            .get(&DataKey::TokenPolicy(token.clone()));
        let (window_start_sec, window_spent) = match existing {
            Some(p) => (p.window_start_sec, p.window_spent),
            None => (env.ledger().timestamp(), 0),
        };

        let policy = TokenPolicy {
            token: token.clone(),
            pq_threshold,
            ed25519_window_cap,
            window_start_sec,
            window_spent,
        };
        let pkey = DataKey::TokenPolicy(token.clone());
        env.storage().persistent().set(&pkey, &policy);
        bump_persistent(&env, &pkey);

        let mut stats = load_stats(&env);
        stats.admin_nonce = config.admin_nonce;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        TokenPolicyUpdated {
            token,
            pq_threshold,
            ed25519_window_cap,
            admin_nonce: config.admin_nonce,
        }
        .publish(&env);
        Ok(())
    }

    /// Create an invoice escrow for any configured SEP-41/SAC token and allocate its 64-bit CAP-84 `mux_id`.
    pub fn create_invoice(
        env: Env,
        client: Address,
        payee: Address,
        token: Address,
        amount: i128,
        memo_hash: BytesN<32>,
        due_sec: u64,
    ) -> Result<u64, VaultError> {
        let _ = load_config(&env)?;
        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }
        let policy = load_policy(&env, &token)?;

        let mux_id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextMuxId)
            .unwrap_or(START_MUX_ID);
        env.storage()
            .instance()
            .set(&DataKey::NextMuxId, &(mux_id + 1));

        let invoice = Invoice {
            mux_id,
            client: client.clone(),
            payee: payee.clone(),
            token: token.clone(),
            amount,
            memo_hash,
            status: InvoiceStatus::Open,
            created_at_sec: env.ledger().timestamp(),
            due_sec,
            nonce: 0,
            requires_pq_at_creation: amount >= policy.pq_threshold,
            released_with_pq: false,
        };

        let ikey = DataKey::Invoice(mux_id);
        env.storage().persistent().set(&ikey, &invoice);
        bump_persistent(&env, &ikey);

        let mut stats = load_stats(&env);
        stats.total_invoices += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        InvoiceCreated {
            mux_id,
            client,
            payee,
            token,
            amount,
        }
        .publish(&env);
        Ok(mux_id)
    }

    /// Canonical CAP-84 deposit entry point. Accepts a real `W...` MuxedAddress pointing to this contract
    /// and forwards it directly to `TokenClient::transfer` so the token emits `to_muxed_id: Some(mux_id)` on-chain.
    pub fn fund_invoice(env: Env, to: MuxedAddress, payer: Address) -> Result<(), VaultError> {
        let _ = load_config(&env)?;
        payer.require_auth();

        if to.address() != env.current_contract_address() {
            return Err(VaultError::WrongVaultAddress);
        }
        let mux_id = to.id().ok_or(VaultError::MissingMuxId)?;

        let mut invoice = load_invoice(&env, mux_id)?;
        if invoice.status != InvoiceStatus::Open {
            return Err(VaultError::InvalidStatus);
        }

        let new_escrowed = load_escrowed(&env, &invoice.token)
            .checked_add(invoice.amount)
            .ok_or(VaultError::ArithmeticOverflow)?;

        // Checks-Effects-Interactions: mark state & liability before token call
        invoice.status = InvoiceStatus::Funded;
        let ikey = DataKey::Invoice(mux_id);
        env.storage().persistent().set(&ikey, &invoice);
        bump_persistent(&env, &ikey);
        save_escrowed(&env, &invoice.token, new_escrowed);

        let mut stats = load_stats(&env);
        stats.funded_count += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        // Pass the CAP-84 `MuxedAddress` (`W...`) directly so the SAC emits `to_muxed_id`
        let token_client = TokenClient::new(&env, &invoice.token);
        token_client.transfer(&payer, &to, &invoice.amount);

        InvoiceFunded {
            mux_id,
            payer,
            token: invoice.token,
            amount: invoice.amount,
        }
        .publish(&env);
        Ok(())
    }

    /// Release a funded invoice below `pq_threshold` and within the rolling 24h Ed25519 cap.
    pub fn release_standard(env: Env, mux_id: u64) -> Result<(), VaultError> {
        let config = load_config(&env)?;
        config.admin.require_auth();

        let mut invoice = load_invoice(&env, mux_id)?;
        if invoice.status != InvoiceStatus::Funded {
            return Err(VaultError::InvalidStatus);
        }

        consume_standard_allowance(&env, &invoice.token, invoice.amount)?;

        let new_escrowed = load_escrowed(&env, &invoice.token)
            .checked_sub(invoice.amount)
            .ok_or(VaultError::ArithmeticOverflow)?;

        invoice.status = InvoiceStatus::Released;
        invoice.released_with_pq = false;
        invoice.nonce += 1;
        let ikey = DataKey::Invoice(mux_id);
        env.storage().persistent().set(&ikey, &invoice);
        bump_persistent(&env, &ikey);
        save_escrowed(&env, &invoice.token, new_escrowed);

        let mut stats = load_stats(&env);
        stats.released_count += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        let token_client = TokenClient::new(&env, &invoice.token);
        token_client.transfer(
            &env.current_contract_address(),
            &invoice.payee,
            &invoice.amount,
        );

        InvoiceReleased {
            mux_id,
            payee: invoice.payee,
            token: invoice.token,
            amount: invoice.amount,
            used_pq: false,
        }
        .publish(&env);
        Ok(())
    }

    /// Release ANY funded invoice (required when >= `pq_threshold` or 24h Ed25519 cap reached)
    /// using native CAP-87 FIPS 204 ML-DSA-44 signature verification and a per-invoice nonce.
    pub fn release_pq(
        env: Env,
        mux_id: u64,
        pq_signature: BytesN<2420>,
    ) -> Result<(), VaultError> {
        let config = load_config(&env)?;
        let mut invoice = load_invoice(&env, mux_id)?;
        if invoice.status != InvoiceStatus::Funded {
            return Err(VaultError::InvalidStatus);
        }

        let payload = Self::build_release_message(env.clone(), mux_id)?;
        env.crypto().ml_dsa_44_verify(
            &config.pq_pubkey,
            &payload,
            &pq_signature,
            &config.pq_context,
        );

        let new_escrowed = load_escrowed(&env, &invoice.token)
            .checked_sub(invoice.amount)
            .ok_or(VaultError::ArithmeticOverflow)?;

        invoice.status = InvoiceStatus::Released;
        invoice.released_with_pq = true;
        invoice.nonce += 1;
        let ikey = DataKey::Invoice(mux_id);
        env.storage().persistent().set(&ikey, &invoice);
        bump_persistent(&env, &ikey);
        save_escrowed(&env, &invoice.token, new_escrowed);

        let mut stats = load_stats(&env);
        stats.released_count += 1;
        stats.pq_released_count += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        let token_client = TokenClient::new(&env, &invoice.token);
        token_client.transfer(
            &env.current_contract_address(),
            &invoice.payee,
            &invoice.amount,
        );

        InvoiceReleased {
            mux_id,
            payee: invoice.payee,
            token: invoice.token,
            amount: invoice.amount,
            used_pq: true,
        }
        .publish(&env);
        Ok(())
    }

    /// Refund a funded invoice back to the client. Enforces the same dual-tier PQ threshold + 24h Ed25519 cap.
    pub fn refund_invoice(
        env: Env,
        mux_id: u64,
        pq_signature: Option<BytesN<2420>>,
    ) -> Result<(), VaultError> {
        let config = load_config(&env)?;
        let mut invoice = load_invoice(&env, mux_id)?;
        if invoice.status != InvoiceStatus::Funded {
            return Err(VaultError::InvalidStatus);
        }

        let used_pq = match pq_signature {
            Some(sig) => {
                let payload = Self::build_refund_message(env.clone(), mux_id)?;
                env.crypto().ml_dsa_44_verify(
                    &config.pq_pubkey,
                    &payload,
                    &sig,
                    &config.pq_context,
                );
                true
            }
            None => {
                config.admin.require_auth();
                consume_standard_allowance(&env, &invoice.token, invoice.amount)?;
                false
            }
        };

        let new_escrowed = load_escrowed(&env, &invoice.token)
            .checked_sub(invoice.amount)
            .ok_or(VaultError::ArithmeticOverflow)?;

        invoice.status = InvoiceStatus::Refunded;
        invoice.nonce += 1;
        let ikey = DataKey::Invoice(mux_id);
        env.storage().persistent().set(&ikey, &invoice);
        bump_persistent(&env, &ikey);
        save_escrowed(&env, &invoice.token, new_escrowed);

        let mut stats = load_stats(&env);
        stats.refunded_count += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        let token_client = TokenClient::new(&env, &invoice.token);
        token_client.transfer(
            &env.current_contract_address(),
            &invoice.client,
            &invoice.amount,
        );

        InvoiceRefunded {
            mux_id,
            client: invoice.client,
            token: invoice.token,
            amount: invoice.amount,
            used_pq,
        }
        .publish(&env);
        Ok(())
    }

    /// Recover uncredited surplus sent directly to the contract or a `W...` address bypassing `fund_invoice`.
    /// Strictly bounded to `token.balance(self) - escrowed_balance(token)` and requires ML-DSA-44 PQ authorization.
    pub fn sweep_surplus(
        env: Env,
        token: Address,
        recipient: Address,
        amount: i128,
        pq_signature: BytesN<2420>,
    ) -> Result<(), VaultError> {
        let mut config = load_config(&env)?;
        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }

        let token_client = TokenClient::new(&env, &token);
        let actual_balance = token_client.balance(&env.current_contract_address());
        let escrowed = load_escrowed(&env, &token);
        let surplus = actual_balance.saturating_sub(escrowed);
        if amount > surplus {
            return Err(VaultError::ExceedsUncreditedSurplus);
        }

        let payload = Self::build_sweep_message(env.clone(), token.clone(), recipient.clone(), amount)?;
        env.crypto().ml_dsa_44_verify(
            &config.pq_pubkey,
            &payload,
            &pq_signature,
            &config.pq_context,
        );

        config.admin_nonce += 1;
        env.storage().instance().set(&DataKey::Config, &config);

        let mut stats = load_stats(&env);
        stats.admin_nonce = config.admin_nonce;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        token_client.transfer(&env.current_contract_address(), &recipient, &amount);

        SurplusSwept {
            token,
            recipient,
            amount,
            admin_nonce: config.admin_nonce,
        }
        .publish(&env);
        Ok(())
    }

    /// Rotate the vault's ML-DSA-44 public key, authorized strictly by the current ML-DSA-44 key.
    pub fn rotate_pq_key(
        env: Env,
        new_pubkey: BytesN<1312>,
        pq_signature: BytesN<2420>,
    ) -> Result<(), VaultError> {
        let mut config = load_config(&env)?;
        let payload = Self::build_rotate_message(env.clone(), new_pubkey.clone())?;
        env.crypto().ml_dsa_44_verify(
            &config.pq_pubkey,
            &payload,
            &pq_signature,
            &config.pq_context,
        );

        let new_hash: BytesN<32> = env.crypto().sha256(&new_pubkey.clone().into()).into();
        config.pq_pubkey = new_pubkey;
        config.admin_nonce += 1;
        env.storage().instance().set(&DataKey::Config, &config);

        let mut stats = load_stats(&env);
        stats.admin_nonce = config.admin_nonce;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        PqKeyRotated {
            admin_nonce: config.admin_nonce,
            new_pubkey_sha256: new_hash,
        }
        .publish(&env);
        Ok(())
    }

    // --- Canonical payload builders (bind network_id, contract address, target fields, and nonce) ---

    pub fn build_release_message(env: Env, mux_id: u64) -> Result<Bytes, VaultError> {
        let _ = load_config(&env)?;
        let invoice = load_invoice(&env, mux_id)?;
        let mut msg = build_envelope_prefix(&env, b"BELLVAULT:REL:V2:");
        msg.extend_from_slice(&invoice.mux_id.to_be_bytes());
        append_address_str(&mut msg, &invoice.token);
        append_address_str(&mut msg, &invoice.payee);
        msg.extend_from_slice(&invoice.amount.to_be_bytes());
        msg.extend_from_slice(&invoice.memo_hash.to_array());
        msg.extend_from_slice(&invoice.nonce.to_be_bytes());
        Ok(msg)
    }

    pub fn build_refund_message(env: Env, mux_id: u64) -> Result<Bytes, VaultError> {
        let _ = load_config(&env)?;
        let invoice = load_invoice(&env, mux_id)?;
        let mut msg = build_envelope_prefix(&env, b"BELLVAULT:REF:V2:");
        msg.extend_from_slice(&invoice.mux_id.to_be_bytes());
        append_address_str(&mut msg, &invoice.token);
        append_address_str(&mut msg, &invoice.client);
        msg.extend_from_slice(&invoice.amount.to_be_bytes());
        msg.extend_from_slice(&invoice.memo_hash.to_array());
        msg.extend_from_slice(&invoice.nonce.to_be_bytes());
        Ok(msg)
    }

    pub fn build_policy_message(
        env: Env,
        token: Address,
        pq_threshold: i128,
        ed25519_window_cap: i128,
    ) -> Result<Bytes, VaultError> {
        let config = load_config(&env)?;
        let mut msg = build_envelope_prefix(&env, b"BELLVAULT:POL:V2:");
        append_address_str(&mut msg, &token);
        msg.extend_from_slice(&pq_threshold.to_be_bytes());
        msg.extend_from_slice(&ed25519_window_cap.to_be_bytes());
        msg.extend_from_slice(&config.admin_nonce.to_be_bytes());
        Ok(msg)
    }

    pub fn build_sweep_message(
        env: Env,
        token: Address,
        recipient: Address,
        amount: i128,
    ) -> Result<Bytes, VaultError> {
        let config = load_config(&env)?;
        let mut msg = build_envelope_prefix(&env, b"BELLVAULT:SWP:V2:");
        append_address_str(&mut msg, &token);
        append_address_str(&mut msg, &recipient);
        msg.extend_from_slice(&amount.to_be_bytes());
        msg.extend_from_slice(&config.admin_nonce.to_be_bytes());
        Ok(msg)
    }

    pub fn build_rotate_message(env: Env, new_pubkey: BytesN<1312>) -> Result<Bytes, VaultError> {
        let config = load_config(&env)?;
        let new_hash: BytesN<32> = env.crypto().sha256(&new_pubkey.into()).into();
        let mut msg = build_envelope_prefix(&env, b"BELLVAULT:ROT:V2:");
        msg.extend_from_slice(&new_hash.to_array());
        msg.extend_from_slice(&config.admin_nonce.to_be_bytes());
        Ok(msg)
    }

    // --- Read-only getters ---

    pub fn get_config(env: Env) -> Result<VaultConfig, VaultError> {
        load_config(&env)
    }

    pub fn get_token_policy(env: Env, token: Address) -> Result<TokenPolicy, VaultError> {
        load_policy(&env, &token)
    }

    pub fn get_invoice(env: Env, mux_id: u64) -> Result<Invoice, VaultError> {
        load_invoice(&env, mux_id)
    }

    pub fn get_escrowed_balance(env: Env, token: Address) -> Result<i128, VaultError> {
        let _ = load_config(&env)?;
        Ok(load_escrowed(&env, &token))
    }

    pub fn get_stats(env: Env) -> Result<VaultStats, VaultError> {
        let _ = load_config(&env)?;
        Ok(load_stats(&env))
    }
}

#[cfg(test)]
mod test;
