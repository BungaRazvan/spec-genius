AVAILABLE_PERMISSIONS: list[tuple[str, str]] = [
    ("accounts.view_tenant", "Accounts: View tenant"),
    ("accounts.update_tenant_settings", "Accounts: Update tenant settings"),
    ("accounts.manage_members", "Accounts: Manage members"),
    ("accounts.manage_teams", "Accounts: Manage teams"),
    ("accounts.manage_custom_roles", "Accounts: Manage custom roles"),
    ("accounts.manage_sso_branding", "Accounts: Manage SSO & branding"),
    ("accounts.edit_content", "Accounts: Edit content"),
    ("accounts.view_team", "Accounts: View team"),
    ("contracts.list_parties", "Contracts: List parties"),
    ("contracts.create_party", "Contracts: Create party"),
    ("contracts.view_party", "Contracts: View party"),
    ("contracts.edit_party", "Contracts: Edit party"),
    ("contracts.list_contracts", "Contracts: List contracts"),
    ("contracts.create_contract", "Contracts: Create contract"),
    ("contracts.view_contract", "Contracts: View contract"),
    ("contracts.edit_contract", "Contracts: Edit contract"),
    ("contracts.delete_contract", "Contracts: Delete contract"),
    ("contracts.view_diff", "Contracts: View diff"),
]

AVAILABLE_FEATURE_FLAGS: list[tuple[str, str]] = [
    ("teams", "Teams"),
    ("custom_roles", "Custom roles"),
    ("sso_branding", "SSO & branding"),
    ("version_diffs", "Version diffs"),
    ("demo_sandbox", "Demo sandbox"),
]
