# contracts/rules.py
import rules

from accounts.features import has_feature
from accounts.models.tenant import PERMISSION_DEFAULT_ROLES
from accounts.rules import (
    can_edit_in_tenant,
    has_tenant,
    is_team_member,
    is_tenant_admin,
    _get_membership,
)


@rules.predicate
def can_access_contract_team(user, contract):
    """Unassigned contracts are visible to any tenant member; team-scoped contracts require team membership or tenant admin."""

    if contract is None:
        return False

    if contract.team is None:
        return True

    return is_team_member(user, contract.team)


@rules.predicate
def can_view_party(user, party):
    return bool(party and has_tenant(user, party.tenant))


@rules.predicate
def can_edit_party(user, party):
    return bool(party and can_edit_in_tenant(user, party.tenant))


@rules.predicate
def can_view_contract(user, contract):
    if not contract:
        return False

    return has_tenant(user, contract.tenant) and can_access_contract_team(
        user, contract
    )


@rules.predicate
def can_edit_contract(user, contract):
    if not contract:
        return False

    return can_edit_in_tenant(user, contract.tenant) and can_access_contract_team(
        user, contract
    )


@rules.predicate
def can_delete_contract(user, contract):
    if not contract:
        return False

    return is_tenant_admin(user, contract.tenant) and can_access_contract_team(
        user, contract
    )


def _contract_feature(codename: str, feature: str):
    """Contract access, plus the workspace's feature flag, plus the role permission."""

    @rules.predicate(name=codename)
    def _predicate(user, contract):
        if not can_view_contract(user, contract):
            return False

        if not has_feature(contract.tenant, feature):
            return False

        return _get_membership(user, contract.tenant).has_permission(
            codename, default_roles=PERMISSION_DEFAULT_ROLES[codename]
        )

    return _predicate


def _tenant_feature(codename: str, feature: str):
    """For what belongs to the workspace; pass the Tenant as obj."""

    @rules.predicate(name=codename)
    def _predicate(user, tenant):
        if not tenant or not has_tenant(user, tenant):
            return False

        if not has_feature(tenant, feature):
            return False

        return _get_membership(user, tenant).has_permission(
            codename, default_roles=PERMISSION_DEFAULT_ROLES[codename]
        )

    return _predicate


for _codename in (
    "contracts.view_delivery_profiles",
    "contracts.edit_delivery_profiles",
):
    rules.add_perm(_codename, _tenant_feature(_codename, "delivery_profiles"))

rules.add_perm(
    "contracts.view_delivery_calendar",
    _tenant_feature("contracts.view_delivery_calendar", "delivery_calendar"),
)
rules.add_perm(
    "contracts.share_diagrams",
    _tenant_feature("contracts.share_diagrams", "diagram_sharing"),
)

rules.add_perm(
    "contracts.view_diff",
    _contract_feature("contracts.view_diff", "version_diffs"),
)
rules.add_perm(
    "contracts.generate_sample",
    _contract_feature("contracts.generate_sample", "sample_generation"),
)
rules.add_perm(
    "contracts.validate_file",
    _contract_feature("contracts.validate_file", "file_validation"),
)

rules.add_perm(
    "contracts.manage_reviews",
    _contract_feature("contracts.manage_reviews", "client_review"),
)

for _codename, _feature in (
    ("contracts.view_data_model", "data_model"),
    ("contracts.edit_data_model", "data_model"),
    ("contracts.view_workflow", "workflow_designer"),
    ("contracts.edit_workflow", "workflow_designer"),
):
    rules.add_perm(_codename, _contract_feature(_codename, _feature))

# Tenant-level permissions (pass request.tenant as obj)
rules.add_perm("contracts.list_parties", has_tenant)
rules.add_perm("contracts.create_party", has_tenant & can_edit_in_tenant)
rules.add_perm("contracts.list_contracts", has_tenant)
rules.add_perm("contracts.create_contract", has_tenant & can_edit_in_tenant)

# Object-level permissions (pass Party or Contract instance as obj)
rules.add_perm("contracts.view_party", can_view_party)
rules.add_perm("contracts.edit_party", can_edit_party)
rules.add_perm("contracts.view_contract", can_view_contract)
rules.add_perm("contracts.edit_contract", can_edit_contract)
rules.add_perm("contracts.delete_contract", can_delete_contract)
