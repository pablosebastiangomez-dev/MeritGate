#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Env, String,
};

pub const DEFAULT_VAULT_AMOUNT_STROOPS: i128 = 55_550_000_000; // 5,555 XLM
const INSTANCE_TTL_THRESHOLD: u32 = 17_280; // ~1 day
const INSTANCE_TTL_EXTEND_TO: u32 = 518_400; // ~30 days

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidAmount = 3,
    EmptyCode = 4,
    AlreadyClaimed = 5,
    InvalidCode = 6,
    InsufficientVaultBalance = 7,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Config,
    Claimed,
    ClaimedBy,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultConfig {
    pub admin: Address,
    pub xlm_token: Address,
    pub vault_code: String,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultStatus {
    pub initialized: bool,
    pub claimed: bool,
    pub amount: i128,
    pub balance: i128,
    pub xlm_token: Address,
    pub admin: Address,
    pub claimed_by: Option<Address>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultInitializedEvent {
    #[topic]
    pub admin: Address,
    pub xlm_token: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultClaimedEvent {
    #[topic]
    pub claimant: Address,
    pub amount: i128,
}

#[contract]
pub struct VaultContract;

#[contractimpl]
impl VaultContract {
    /// Initializes La Bóveda with an admin, the XLM SAC token address,
    /// the unlock code (e.g. "Ship It"), and the payout amount in stroops
    /// (e.g. 55_550_000_000 stroops = 5,555 XLM).
    pub fn init(
        env: Env,
        admin: Address,
        xlm_token: Address,
        vault_code: String,
        amount: i128,
    ) -> Result<(), VaultError> {
        if env.storage().instance().has(&DataKey::Config) {
            return Err(VaultError::AlreadyInitialized);
        }
        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }
        if vault_code.is_empty() {
            return Err(VaultError::EmptyCode);
        }

        admin.require_auth();

        let config = VaultConfig {
            admin: admin.clone(),
            xlm_token: xlm_token.clone(),
            vault_code,
            amount,
        };

        env.storage().instance().set(&DataKey::Config, &config);
        env.storage().instance().set(&DataKey::Claimed, &false);
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND_TO);

        VaultInitializedEvent {
            admin,
            xlm_token,
            amount,
        }
        .publish(&env);

        Ok(())
    }

    /// Claims the vault payout when `claimant` authenticates and presents the exact unlock code.
    pub fn claim(env: Env, claimant: Address, code: String) -> Result<(), VaultError> {
        claimant.require_auth();

        let config: VaultConfig = env
            .storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(VaultError::NotInitialized)?;

        let claimed: bool = env
            .storage()
            .instance()
            .get(&DataKey::Claimed)
            .unwrap_or(false);

        if claimed {
            return Err(VaultError::AlreadyClaimed);
        }

        if code != config.vault_code {
            return Err(VaultError::InvalidCode);
        }

        let token_client = token::Client::new(&env, &config.xlm_token);
        let vault_address = env.current_contract_address();
        let balance = token_client.balance(&vault_address);

        if balance < config.amount {
            return Err(VaultError::InsufficientVaultBalance);
        }

        // Checks-Effects-Interactions: mark claimed before external token transfer
        env.storage().instance().set(&DataKey::Claimed, &true);
        env.storage()
            .instance()
            .set(&DataKey::ClaimedBy, &claimant);
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_EXTEND_TO);

        token_client.transfer(&vault_address, &claimant, &config.amount);

        VaultClaimedEvent {
            claimant,
            amount: config.amount,
        }
        .publish(&env);

        Ok(())
    }

    /// Returns the full status of the vault including live XLM token balance.
    pub fn get_status(env: Env) -> Result<VaultStatus, VaultError> {
        let config: VaultConfig = env
            .storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(VaultError::NotInitialized)?;

        let claimed: bool = env
            .storage()
            .instance()
            .get(&DataKey::Claimed)
            .unwrap_or(false);

        let claimed_by: Option<Address> = env.storage().instance().get(&DataKey::ClaimedBy);
        let token_client = token::Client::new(&env, &config.xlm_token);
        let balance = token_client.balance(&env.current_contract_address());

        Ok(VaultStatus {
            initialized: true,
            claimed,
            amount: config.amount,
            balance,
            xlm_token: config.xlm_token,
            admin: config.admin,
            claimed_by,
        })
    }

    /// Returns the configured vault payout amount in stroops.
    pub fn get_amount(env: Env) -> Result<i128, VaultError> {
        let config: VaultConfig = env
            .storage()
            .instance()
            .get(&DataKey::Config)
            .ok_or(VaultError::NotInitialized)?;
        Ok(config.amount)
    }

    /// Returns true if the vault has already been claimed.
    pub fn is_claimed(env: Env) -> bool {
        env.storage()
            .instance()
            .get(&DataKey::Claimed)
            .unwrap_or(false)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::Address as _;
    use soroban_sdk::{token::StellarAssetClient, Env, String};

    fn setup_vault(
        env: &Env,
        fund_amount: i128,
    ) -> (VaultContractClient<'_>, Address, Address, Address) {
        let admin = Address::generate(env);
        let token_admin = Address::generate(env);
        let sac = env.register_stellar_asset_contract_v2(token_admin);
        let xlm_token = sac.address();

        let contract_id = env.register(VaultContract, ());
        let client = VaultContractClient::new(env, &contract_id);

        client.init(
            &admin,
            &xlm_token,
            &String::from_str(env, "Ship It"),
            &DEFAULT_VAULT_AMOUNT_STROOPS,
        );

        if fund_amount > 0 {
            let asset_admin = StellarAssetClient::new(env, &xlm_token);
            asset_admin.mint(&contract_id, &fund_amount);
        }

        (client, contract_id, admin, xlm_token)
    }

    #[test]
    fn test_init_and_read_helpers() {
        let env = Env::default();
        env.mock_all_auths();

        let (client, _, admin, xlm_token) = setup_vault(&env, DEFAULT_VAULT_AMOUNT_STROOPS);

        assert!(!client.is_claimed());
        assert_eq!(client.get_amount(), DEFAULT_VAULT_AMOUNT_STROOPS);

        let status = client.get_status();
        assert!(status.initialized);
        assert!(!status.claimed);
        assert_eq!(status.amount, DEFAULT_VAULT_AMOUNT_STROOPS);
        assert_eq!(status.balance, DEFAULT_VAULT_AMOUNT_STROOPS);
        assert_eq!(status.admin, admin);
        assert_eq!(status.xlm_token, xlm_token);
        assert_eq!(status.claimed_by, None);
    }

    #[test]
    fn test_claim_succeeds_with_correct_code() {
        let env = Env::default();
        env.mock_all_auths();

        let (client, contract_id, _, xlm_token) = setup_vault(&env, DEFAULT_VAULT_AMOUNT_STROOPS);
        let claimant = Address::generate(&env);

        client.claim(&claimant, &String::from_str(&env, "Ship It"));

        assert!(client.is_claimed());
        let token_client = token::Client::new(&env, &xlm_token);
        assert_eq!(token_client.balance(&claimant), DEFAULT_VAULT_AMOUNT_STROOPS);
        assert_eq!(token_client.balance(&contract_id), 0);

        let status = client.get_status();
        assert!(status.claimed);
        assert_eq!(status.claimed_by, Some(claimant));
        assert_eq!(status.balance, 0);
    }

    #[test]
    fn test_claim_rejects_wrong_code() {
        let env = Env::default();
        env.mock_all_auths();

        let (client, _, _, _) = setup_vault(&env, DEFAULT_VAULT_AMOUNT_STROOPS);
        let claimant = Address::generate(&env);

        let result = client.try_claim(&claimant, &String::from_str(&env, "ship it"));
        assert_eq!(result, Err(Ok(VaultError::InvalidCode)));
        assert!(!client.is_claimed());
    }

    #[test]
    fn test_claim_rejects_double_claim() {
        let env = Env::default();
        env.mock_all_auths();

        let (client, _, _, _) = setup_vault(&env, DEFAULT_VAULT_AMOUNT_STROOPS * 2);
        let claimant_a = Address::generate(&env);
        let claimant_b = Address::generate(&env);

        client.claim(&claimant_a, &String::from_str(&env, "Ship It"));
        let second = client.try_claim(&claimant_b, &String::from_str(&env, "Ship It"));
        assert_eq!(second, Err(Ok(VaultError::AlreadyClaimed)));
    }

    #[test]
    fn test_claim_rejects_insufficient_balance() {
        let env = Env::default();
        env.mock_all_auths();

        let (client, _, _, _) = setup_vault(&env, 1_000_000);
        let claimant = Address::generate(&env);

        let result = client.try_claim(&claimant, &String::from_str(&env, "Ship It"));
        assert_eq!(result, Err(Ok(VaultError::InsufficientVaultBalance)));
        assert!(!client.is_claimed());
    }

    #[test]
    fn test_cannot_reinitialize() {
        let env = Env::default();
        env.mock_all_auths();

        let (client, _, admin, xlm_token) = setup_vault(&env, DEFAULT_VAULT_AMOUNT_STROOPS);
        let second = client.try_init(
            &admin,
            &xlm_token,
            &String::from_str(&env, "Other"),
            &DEFAULT_VAULT_AMOUNT_STROOPS,
        );
        assert_eq!(second, Err(Ok(VaultError::AlreadyInitialized)));
    }
}
