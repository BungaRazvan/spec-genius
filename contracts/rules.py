# contracts/rules.py
import rules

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


@rules.predicate
def can_view_diff(user, contract):
    if not can_view_contract(user, contract):
        return False

    membership = _get_membership(user, contract.tenant)

    if not membership:
        return False

    return membership.has_permission(
        "contracts.view_diff",
    )


rules.add_perm("contracts.view_diff", can_view_diff)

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
