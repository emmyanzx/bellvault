#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, Bytes,
    BytesN, Env,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidAmount = 3,
    InvalidThreshold = 4,
    InvoiceNotFound = 5,
    InvalidStatus = 6,
    RequiresPostQuantum = 7,
    InvalidContext = 8,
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
    pub pq_threshold: i128,
    pub pq_pubkey: BytesN<1312>,
    pub pq_context: Bytes,
    pub nonce: u64,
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
    pub requires_pq: bool,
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
    pub nonce: u64,
    pub pq_threshold: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Config,
    NextMuxId,
    Invoice(u64),
    Stats,
}

const START_MUX_ID: u64 = 10_001;
const INSTANCE_TTL_THRESHOLD: u32 = 17_280; // ~1 day
const INSTANCE_TTL_BUMP: u32 = 518_400; // ~30 days

#[contract]
pub struct BellVault;

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_BUMP);
}

fn load_config(env: &Env) -> Result<VaultConfig, VaultError> {
    env.storage()
        .instance()
        .get(&DataKey::Config)
        .ok_or(VaultError::NotInitialized)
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
            nonce: 0,
            pq_threshold: 0,
        })
}

fn build_action_payload(
    env: &Env,
    tag: &[u8],
    mux_id: u64,
    amount: i128,
    memo_hash: &BytesN<32>,
    nonce: u64,
) -> Bytes {
    let mut msg = Bytes::new(env);
    msg.extend_from_slice(tag);
    let mut id_buf = [0u8; 56];
    let id_bytes = env.current_contract_address().to_string().to_bytes();
    let copy_len = id_bytes.len().min(56) as usize;
    id_bytes.slice(0..copy_len as u32).copy_into_slice(&mut id_buf[..copy_len]);
    msg.extend_from_slice(&id_buf[..copy_len]);
    msg.extend_from_slice(&mux_id.to_be_bytes());
    msg.extend_from_slice(&amount.to_be_bytes());
    msg.extend_from_slice(&memo_hash.to_array());
    msg.extend_from_slice(&nonce.to_be_bytes());
    msg
}

#[contractimpl]
impl BellVault {
    /// Initialize the single-contract BellVault with dual-tier Ed25519 + NIST ML-DSA-44 (CAP-87) auth.
    pub fn init(
        env: Env,
        admin: Address,
        pq_threshold: i128,
        pq_pubkey: BytesN<1312>,
        pq_context: Bytes,
    ) -> Result<(), VaultError> {
        if env.storage().instance().has(&DataKey::Config) {
            return Err(VaultError::AlreadyInitialized);
        }
        if pq_threshold <= 0 {
            return Err(VaultError::InvalidThreshold);
        }
        if pq_context.len() > 255 {
            return Err(VaultError::InvalidContext);
        }

        let config = VaultConfig {
            admin: admin.clone(),
            pq_threshold,
            pq_pubkey,
            pq_context,
            nonce: 0,
        };
        env.storage().instance().set(&DataKey::Config, &config);
        env.storage().instance().set(&DataKey::NextMuxId, &START_MUX_ID);
        env.storage().instance().set(
            &DataKey::Stats,
            &VaultStats {
                total_invoices: 0,
                funded_count: 0,
                released_count: 0,
                pq_released_count: 0,
                refunded_count: 0,
                nonce: 0,
                pq_threshold,
            },
        );
        bump_instance(&env);

        env.events()
            .publish((symbol_short!("init"), admin), pq_threshold);
        Ok(())
    }

    /// Create an invoice escrow and return its 64-bit mux_id for a CAP-84 `W...` muxed contract address.
    pub fn create_invoice(
        env: Env,
        client: Address,
        payee: Address,
        token: Address,
        amount: i128,
        memo_hash: BytesN<32>,
        due_sec: u64,
    ) -> Result<u64, VaultError> {
        let config = load_config(&env)?;
        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }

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
            token,
            amount,
            memo_hash,
            status: InvoiceStatus::Open,
            created_at_sec: env.ledger().timestamp(),
            due_sec,
            requires_pq: amount >= config.pq_threshold,
            released_with_pq: false,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Invoice(mux_id), &invoice);
        env.storage().persistent().extend_ttl(
            &DataKey::Invoice(mux_id),
            INSTANCE_TTL_THRESHOLD,
            INSTANCE_TTL_BUMP,
        );

        let mut stats = load_stats(&env);
        stats.total_invoices += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        env.events()
            .publish((symbol_short!("created"), mux_id), (client, payee, amount));
        Ok(mux_id)
    }

    /// Fund an open invoice by transferring exact SAC token amount into this single vault contract.
    pub fn fund_invoice(env: Env, mux_id: u64, payer: Address) -> Result<(), VaultError> {
        let _ = load_config(&env)?;
        payer.require_auth();

        let mut invoice: Invoice = env
            .storage()
            .persistent()
            .get(&DataKey::Invoice(mux_id))
            .ok_or(VaultError::InvoiceNotFound)?;
        if invoice.status != InvoiceStatus::Open {
            return Err(VaultError::InvalidStatus);
        }

        let token_client = token::Client::new(&env, &invoice.token);
        token_client.transfer(&payer, &env.current_contract_address(), &invoice.amount);

        invoice.status = InvoiceStatus::Funded;
        env.storage()
            .persistent()
            .set(&DataKey::Invoice(mux_id), &invoice);
        env.storage().persistent().extend_ttl(
            &DataKey::Invoice(mux_id),
            INSTANCE_TTL_THRESHOLD,
            INSTANCE_TTL_BUMP,
        );

        let mut stats = load_stats(&env);
        stats.funded_count += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        env.events()
            .publish((symbol_short!("funded"), mux_id), (payer, invoice.amount));
        Ok(())
    }

    /// Release a funded invoice below `pq_threshold` using standard Ed25519 admin auth.
    pub fn release_standard(env: Env, mux_id: u64) -> Result<(), VaultError> {
        let config = load_config(&env)?;
        config.admin.require_auth();

        let mut invoice: Invoice = env
            .storage()
            .persistent()
            .get(&DataKey::Invoice(mux_id))
            .ok_or(VaultError::InvoiceNotFound)?;
        if invoice.status != InvoiceStatus::Funded {
            return Err(VaultError::InvalidStatus);
        }
        if invoice.amount >= config.pq_threshold {
            return Err(VaultError::RequiresPostQuantum);
        }

        let token_client = token::Client::new(&env, &invoice.token);
        token_client.transfer(&env.current_contract_address(), &invoice.payee, &invoice.amount);

        invoice.status = InvoiceStatus::Released;
        invoice.released_with_pq = false;
        env.storage()
            .persistent()
            .set(&DataKey::Invoice(mux_id), &invoice);

        let mut stats = load_stats(&env);
        stats.released_count += 1;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        env.events()
            .publish((symbol_short!("rel_std"), mux_id), invoice.amount);
        Ok(())
    }

    /// Release ANY funded invoice (required for >= `pq_threshold`) using native CAP-87 ML-DSA-44 verification.
    pub fn release_pq(
        env: Env,
        mux_id: u64,
        signature: BytesN<2420>,
    ) -> Result<(), VaultError> {
        let mut config = load_config(&env)?;
        let mut invoice: Invoice = env
            .storage()
            .persistent()
            .get(&DataKey::Invoice(mux_id))
            .ok_or(VaultError::InvoiceNotFound)?;
        if invoice.status != InvoiceStatus::Funded {
            return Err(VaultError::InvalidStatus);
        }

        let payload = Self::build_release_message(env.clone(), mux_id)?;
        env.crypto()
            .ml_dsa_44_verify(&config.pq_pubkey, &payload, &signature, &config.pq_context);

        config.nonce += 1;
        env.storage().instance().set(&DataKey::Config, &config);

        let token_client = token::Client::new(&env, &invoice.token);
        token_client.transfer(&env.current_contract_address(), &invoice.payee, &invoice.amount);

        invoice.status = InvoiceStatus::Released;
        invoice.released_with_pq = true;
        env.storage()
            .persistent()
            .set(&DataKey::Invoice(mux_id), &invoice);

        let mut stats = load_stats(&env);
        stats.released_count += 1;
        stats.pq_released_count += 1;
        stats.nonce = config.nonce;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        env.events()
            .publish((symbol_short!("rel_pq"), mux_id), invoice.amount);
        Ok(())
    }

    /// Refund a funded invoice back to the client (requires ML-DSA-44 if >= threshold).
    pub fn refund_invoice(
        env: Env,
        mux_id: u64,
        pq_signature: Option<BytesN<2420>>,
    ) -> Result<(), VaultError> {
        let mut config = load_config(&env)?;
        let mut invoice: Invoice = env
            .storage()
            .persistent()
            .get(&DataKey::Invoice(mux_id))
            .ok_or(VaultError::InvoiceNotFound)?;
        if invoice.status != InvoiceStatus::Funded {
            return Err(VaultError::InvalidStatus);
        }

        if invoice.amount >= config.pq_threshold {
            let sig = pq_signature.ok_or(VaultError::RequiresPostQuantum)?;
            let payload = Self::build_refund_message(env.clone(), mux_id)?;
            env.crypto()
                .ml_dsa_44_verify(&config.pq_pubkey, &payload, &sig, &config.pq_context);
            config.nonce += 1;
            env.storage().instance().set(&DataKey::Config, &config);
        } else {
            config.admin.require_auth();
        }

        let token_client = token::Client::new(&env, &invoice.token);
        token_client.transfer(&env.current_contract_address(), &invoice.client, &invoice.amount);

        invoice.status = InvoiceStatus::Refunded;
        env.storage()
            .persistent()
            .set(&DataKey::Invoice(mux_id), &invoice);

        let mut stats = load_stats(&env);
        stats.refunded_count += 1;
        stats.nonce = config.nonce;
        env.storage().instance().set(&DataKey::Stats, &stats);
        bump_instance(&env);

        env.events()
            .publish((symbol_short!("refund"), mux_id), invoice.amount);
        Ok(())
    }

    /// Canonical message bytes for ML-DSA-44 release approval (prevents mismatch between off-chain signer and on-chain verifier).
    pub fn build_release_message(env: Env, mux_id: u64) -> Result<Bytes, VaultError> {
        let config = load_config(&env)?;
        let invoice: Invoice = env
            .storage()
            .persistent()
            .get(&DataKey::Invoice(mux_id))
            .ok_or(VaultError::InvoiceNotFound)?;
        Ok(build_action_payload(
            &env,
            b"BELLVAULT:REL:V1:",
            invoice.mux_id,
            invoice.amount,
            &invoice.memo_hash,
            config.nonce,
        ))
    }

    /// Canonical message bytes for ML-DSA-44 refund approval.
    pub fn build_refund_message(env: Env, mux_id: u64) -> Result<Bytes, VaultError> {
        let config = load_config(&env)?;
        let invoice: Invoice = env
            .storage()
            .persistent()
            .get(&DataKey::Invoice(mux_id))
            .ok_or(VaultError::InvoiceNotFound)?;
        Ok(build_action_payload(
            &env,
            b"BELLVAULT:REF:V1:",
            invoice.mux_id,
            invoice.amount,
            &invoice.memo_hash,
            config.nonce,
        ))
    }

    /// Return current vault config (admin, threshold, PQ pubkey, context, nonce).
    pub fn get_config(env: Env) -> Result<VaultConfig, VaultError> {
        load_config(&env)
    }

    /// Return invoice record by 64-bit mux_id.
    pub fn get_invoice(env: Env, mux_id: u64) -> Result<Invoice, VaultError> {
        env.storage()
            .persistent()
            .get(&DataKey::Invoice(mux_id))
            .ok_or(VaultError::InvoiceNotFound)
    }

    /// Return aggregate vault stats.
    pub fn get_stats(env: Env) -> Result<VaultStats, VaultError> {
        let _ = load_config(&env)?;
        Ok(load_stats(&env))
    }
}
