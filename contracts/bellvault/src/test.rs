#![cfg(test)]
extern crate std;

use super::*;
use ml_dsa::{Keypair, MlDsa44, Seed, SigningKey};
use soroban_sdk::{
    testutils::{Address as _, Ledger as _, MuxedAddress as _},
    token::{StellarAssetClient, TokenClient},
    Address, Bytes, BytesN, Env, MuxedAddress,
};

const CTX: &[u8] = b"BELLVAULT_V2";

fn make_pq_key(seed_byte: u8) -> (SigningKey<MlDsa44>, BytesN<1312>) {
    let mut raw = [0u8; 32];
    raw[0] = seed_byte;
    raw[31] = seed_byte.wrapping_mul(17);
    let seed = Seed::from(raw);
    let sk = SigningKey::<MlDsa44>::from_seed(&seed);
    let vk_bytes = sk.verifying_key().encode();
    let arr: [u8; 1312] = vk_bytes.as_slice().try_into().unwrap();
    (sk, BytesN::from_array(&Env::default(), &arr))
}

fn pk_in_env(env: &Env, sk: &SigningKey<MlDsa44>) -> BytesN<1312> {
    let vk_bytes = sk.verifying_key().encode();
    let arr: [u8; 1312] = vk_bytes.as_slice().try_into().unwrap();
    BytesN::from_array(env, &arr)
}

fn sign_pq(env: &Env, sk: &SigningKey<MlDsa44>, msg: &Bytes) -> BytesN<2420> {
    let mut raw = std::vec![0u8; msg.len() as usize];
    msg.copy_into_slice(&mut raw);
    let sig = sk.expanded_key().sign_deterministic(&raw, CTX).unwrap();
    let enc = sig.encode();
    let arr: [u8; 2420] = enc.as_slice().try_into().unwrap();
    BytesN::from_array(env, &arr)
}

fn setup() -> (Env, Address, Address, Address, Address, Address, Address, SigningKey<MlDsa44>) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_760_000_000);

    let admin = Address::generate(&env);
    let payer = Address::generate(&env);
    let payee = Address::generate(&env);

    let xlm_admin = Address::generate(&env);
    let xlm_sac = env.register_stellar_asset_contract_v2(xlm_admin);
    let xlm_token = xlm_sac.address();
    StellarAssetClient::new(&env, &xlm_token).mint(&payer, &10_000_0000000);

    let usdc_admin = Address::generate(&env);
    let usdc_sac = env.register_stellar_asset_contract_v2(usdc_admin);
    let usdc_token = usdc_sac.address();
    StellarAssetClient::new(&env, &usdc_token).mint(&payer, &10_000_0000000);

    let vault_id = env.register(BellVault, ());
    let (pq_sk, _) = make_pq_key(7);
    let pk = pk_in_env(&env, &pq_sk);
    let ctx = Bytes::from_slice(&env, CTX);

    let client = BellVaultClient::new(&env, &vault_id);
    // Default XLM policy: PQ >= 50 XLM, 24h Ed25519 cap = 80 XLM
    client.init(&admin, &pk, &ctx, &xlm_token, &50_0000000, &80_0000000);

    (env, vault_id, admin, payer, payee, xlm_token, usdc_token, pq_sk)
}

#[test]
fn test_cap84_muxed_deposit_and_standard_release() {
    let (env, vault_id, _admin, payer, payee, xlm_token, _usdc, _pq_sk) = setup();
    let client = BellVaultClient::new(&env, &vault_id);
    let memo = BytesN::from_array(&env, &[1u8; 32]);

    let mux_id = client.create_invoice(&payer, &payee, &xlm_token, &25_0000000, &memo, &1_760_500_000);
    assert_eq!(mux_id, 10_001);

    // Fund via real CAP-84 MuxedAddress (W...) pointing at vault_id + mux_id
    let muxed_to = MuxedAddress::new(vault_id.clone(), mux_id);
    client.fund_invoice(&muxed_to, &payer);
    assert_eq!(client.get_escrowed_balance(&xlm_token), 25_0000000);

    client.release_standard(&mux_id);
    let inv = client.get_invoice(&mux_id);
    assert_eq!(inv.status, InvoiceStatus::Released);
    assert!(!inv.released_with_pq);
    assert_eq!(client.get_escrowed_balance(&xlm_token), 0);
    assert_eq!(TokenClient::new(&env, &xlm_token).balance(&payee), 25_0000000);
}

#[test]
fn test_wrong_muxed_address_and_missing_mux_id_rejected() {
    let (env, vault_id, _admin, payer, payee, xlm_token, _usdc, _pq_sk) = setup();
    let client = BellVaultClient::new(&env, &vault_id);
    let memo = BytesN::from_array(&env, &[2u8; 32]);
    let mux_id = client.create_invoice(&payer, &payee, &xlm_token, &10_0000000, &memo, &1_760_500_000);

    // Unmuxed contract address (missing mux_id) must fail
    let unmuxed = MuxedAddress::from(vault_id.clone());
    assert_eq!(
        client.try_fund_invoice(&unmuxed, &payer),
        Err(Ok(VaultError::MissingMuxId))
    );

    // Muxed address pointing to a different contract must fail
    let other_contract = Address::generate(&env);
    let wrong_muxed = MuxedAddress::new(other_contract, mux_id);
    assert_eq!(
        client.try_fund_invoice(&wrong_muxed, &payer),
        Err(Ok(VaultError::WrongVaultAddress))
    );
}

#[test]
fn test_high_value_blocks_ed25519_and_releases_with_mldsa44() {
    let (env, vault_id, _admin, payer, payee, xlm_token, _usdc, pq_sk) = setup();
    let client = BellVaultClient::new(&env, &vault_id);
    let memo = BytesN::from_array(&env, &[3u8; 32]);

    // 120 XLM >= 50 XLM threshold
    let mux_id = client.create_invoice(&payer, &payee, &xlm_token, &120_0000000, &memo, &1_760_500_000);
    let muxed_to = MuxedAddress::new(vault_id.clone(), mux_id);
    client.fund_invoice(&muxed_to, &payer);

    // Ed25519 release must fail with RequiresPostQuantum
    assert_eq!(
        client.try_release_standard(&mux_id),
        Err(Ok(VaultError::RequiresPostQuantum))
    );

    // Sign canonical payload with real ML-DSA-44 and release on-chain
    let msg = client.build_release_message(&mux_id);
    let sig = sign_pq(&env, &pq_sk, &msg);
    client.release_pq(&mux_id, &sig);

    let inv = client.get_invoice(&mux_id);
    assert_eq!(inv.status, InvoiceStatus::Released);
    assert!(inv.released_with_pq);
    assert_eq!(inv.nonce, 1);
    assert_eq!(TokenClient::new(&env, &xlm_token).balance(&payee), 120_0000000);
}

#[test]
fn test_rolling_24h_cap_blocks_ed25519_splitting_attack() {
    let (env, vault_id, _admin, payer, payee, xlm_token, _usdc, pq_sk) = setup();
    let client = BellVaultClient::new(&env, &vault_id);
    let memo = BytesN::from_array(&env, &[4u8; 32]);

    // Cap is 80 XLM / 24h; create 3 small 35 XLM invoices (each < 50 XLM threshold)
    let id1 = client.create_invoice(&payer, &payee, &xlm_token, &35_0000000, &memo, &1_760_500_000);
    let id2 = client.create_invoice(&payer, &payee, &xlm_token, &35_0000000, &memo, &1_760_500_000);
    let id3 = client.create_invoice(&payer, &payee, &xlm_token, &35_0000000, &memo, &1_760_500_000);

    for id in [id1, id2, id3] {
        client.fund_invoice(&MuxedAddress::new(vault_id.clone(), id), &payer);
    }

    // First two (35 + 35 = 70 <= 80) succeed via Ed25519
    client.release_standard(&id1);
    client.release_standard(&id2);

    // Third (70 + 35 = 105 > 80) MUST fail via Ed25519
    assert_eq!(
        client.try_release_standard(&id3),
        Err(Ok(VaultError::StandardWindowCapExceeded))
    );

    // Still releasable immediately via ML-DSA-44 PQ signature!
    let msg = client.build_release_message(&id3);
    let sig = sign_pq(&env, &pq_sk, &msg);
    client.release_pq(&id3, &sig);
    assert!(client.get_invoice(&id3).released_with_pq);

    // After 24h window rolls over, Ed25519 small payouts resume cleanly
    env.ledger().set_timestamp(1_760_000_000 + 86_401);
    let id4 = client.create_invoice(&payer, &payee, &xlm_token, &20_0000000, &memo, &1_760_900_000);
    client.fund_invoice(&MuxedAddress::new(vault_id.clone(), id4), &payer);
    client.release_standard(&id4);
    assert_eq!(client.get_invoice(&id4).status, InvoiceStatus::Released);
}

#[test]
#[should_panic]
fn test_tampered_pq_signature_panics_on_verify() {
    let (env, vault_id, _admin, payer, payee, xlm_token, _usdc, pq_sk) = setup();
    let client = BellVaultClient::new(&env, &vault_id);
    let memo = BytesN::from_array(&env, &[5u8; 32]);

    let mux_id = client.create_invoice(&payer, &payee, &xlm_token, &100_0000000, &memo, &1_760_500_000);
    client.fund_invoice(&MuxedAddress::new(vault_id.clone(), mux_id), &payer);

    let msg = client.build_release_message(&mux_id);
    let sig = sign_pq(&env, &pq_sk, &msg);
    let mut bad_bytes = sig.to_array();
    bad_bytes[0] ^= 0xff;
    let bad_sig = BytesN::from_array(&env, &bad_bytes);

    // Host ml_dsa_44_verify must reject tampered signature
    client.release_pq(&mux_id, &bad_sig);
}

#[test]
fn test_multi_token_usdc_policy_and_per_invoice_nonces() {
    let (env, vault_id, _admin, payer, payee, xlm_token, usdc_token, pq_sk) = setup();
    let client = BellVaultClient::new(&env, &vault_id);
    let memo = BytesN::from_array(&env, &[6u8; 32]);

    // Unconfigured USDC token is rejected until PQ-authorized policy is added
    assert_eq!(
        client.try_create_invoice(&payer, &payee, &usdc_token, &250_0000000, &memo, &1_760_500_000),
        Err(Ok(VaultError::UnsupportedToken))
    );

    // Add USDC policy (PQ >= 200 USDC, 24h cap = 500 USDC) signed with ML-DSA-44
    let pol_msg = client.build_policy_message(&usdc_token, &200_0000000, &500_0000000);
    let pol_sig = sign_pq(&env, &pq_sk, &pol_msg);
    client.set_token_policy(&usdc_token, &200_0000000, &500_0000000, &pol_sig);

    // Create two concurrent PQ invoices (one XLM, one USDC) and sign BOTH BEFORE submitting either
    let xlm_id = client.create_invoice(&payer, &payee, &xlm_token, &90_0000000, &memo, &1_760_500_000);
    let usdc_id = client.create_invoice(&payer, &payee, &usdc_token, &300_0000000, &memo, &1_760_500_000);
    client.fund_invoice(&MuxedAddress::new(vault_id.clone(), xlm_id), &payer);
    client.fund_invoice(&MuxedAddress::new(vault_id.clone(), usdc_id), &payer);

    let sig_xlm = sign_pq(&env, &pq_sk, &client.build_release_message(&xlm_id));
    let sig_usdc = sign_pq(&env, &pq_sk, &client.build_release_message(&usdc_id));

    // Per-invoice nonces mean releasing USDC first does NOT invalidate the XLM signature!
    client.release_pq(&usdc_id, &sig_usdc);
    client.release_pq(&xlm_id, &sig_xlm);
    assert_eq!(TokenClient::new(&env, &usdc_token).balance(&payee), 300_0000000);
    assert_eq!(TokenClient::new(&env, &xlm_token).balance(&payee), 90_0000000);
}

#[test]
fn test_surplus_sweep_protects_escrowed_funds() {
    let (env, vault_id, _admin, payer, payee, xlm_token, _usdc, pq_sk) = setup();
    let client = BellVaultClient::new(&env, &vault_id);
    let memo = BytesN::from_array(&env, &[8u8; 32]);

    // Fund a legitimate 60 XLM invoice via fund_invoice
    let mux_id = client.create_invoice(&payer, &payee, &xlm_token, &60_0000000, &memo, &1_760_500_000);
    client.fund_invoice(&MuxedAddress::new(vault_id.clone(), mux_id), &payer);

    // Simulate someone accidentally sending 15 XLM directly to W... bypassing fund_invoice
    let rogue_w = MuxedAddress::new(vault_id.clone(), 99_999);
    TokenClient::new(&env, &xlm_token).transfer(&payer, &rogue_w, &15_0000000);

    // Attempting to sweep 16 XLM (touching escrowed balance) MUST fail
    let bad_sweep_msg = client.build_sweep_message(&xlm_token, &payer, &16_0000000);
    let bad_sig = sign_pq(&env, &pq_sk, &bad_sweep_msg);
    assert_eq!(
        client.try_sweep_surplus(&xlm_token, &payer, &16_0000000, &bad_sig),
        Err(Ok(VaultError::ExceedsUncreditedSurplus))
    );

    // Sweeping exact 15 XLM uncredited surplus succeeds with PQ signature
    let sweep_msg = client.build_sweep_message(&xlm_token, &payer, &15_0000000);
    let sig = sign_pq(&env, &pq_sk, &sweep_msg);
    client.sweep_surplus(&xlm_token, &payer, &15_0000000, &sig);

    // Escrowed 60 XLM remains completely intact in contract
    assert_eq!(TokenClient::new(&env, &xlm_token).balance(&vault_id), 60_0000000);
    assert_eq!(client.get_escrowed_balance(&xlm_token), 60_0000000);
}

#[test]
fn test_pq_key_rotation_and_refund_flow() {
    let (env, vault_id, _admin, payer, payee, xlm_token, _usdc, old_sk) = setup();
    let client = BellVaultClient::new(&env, &vault_id);
    let memo = BytesN::from_array(&env, &[9u8; 32]);

    // Rotate to a brand new ML-DSA-44 key signed by the old key
    let (new_sk, _) = make_pq_key(42);
    let new_pk = pk_in_env(&env, &new_sk);
    let rot_msg = client.build_rotate_message(&new_pk);
    let rot_sig = sign_pq(&env, &old_sk, &rot_msg);
    client.rotate_pq_key(&new_pk, &rot_sig);
    assert_eq!(client.get_config().admin_nonce, 1);

    // High-value refund now verifies strictly under the NEW PQ key
    let mux_id = client.create_invoice(&payer, &payee, &xlm_token, &110_0000000, &memo, &1_760_500_000);
    client.fund_invoice(&MuxedAddress::new(vault_id.clone(), mux_id), &payer);
    assert_eq!(
        client.try_refund_invoice(&mux_id, &None),
        Err(Ok(VaultError::RequiresPostQuantum))
    );

    let ref_msg = client.build_refund_message(&mux_id);
    let ref_sig = sign_pq(&env, &new_sk, &ref_msg);
    client.refund_invoice(&mux_id, &Some(ref_sig));
    assert_eq!(client.get_invoice(&mux_id).status, InvoiceStatus::Refunded);
    assert_eq!(client.get_escrowed_balance(&xlm_token), 0);
}
