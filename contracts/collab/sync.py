"""The two calls request code makes to stay in step with open documents."""

from contracts.collab import broadcast, store


def write_back(contract_id) -> bool:
    """Call before reading a draft. True if the rows were just updated."""
    dirty = store.has_pending(contract_id)

    if dirty:
        broadcast.send_updates(contract_id, store.flush(contract_id))

    return dirty


def rows_changed(contract) -> None:
    """Call after changing a draft's rows, inside the same transaction."""
    if contract.status != contract.Status.DRAFT or contract.is_defunct:
        close(contract.pk, "This version is no longer a draft.")
        return

    broadcast.send_updates(contract.pk, store.refresh(contract.pk))


def close(contract_id, reason: str) -> None:
    if store.is_open(contract_id):
        store.drop(contract_id)
        broadcast.kick(contract_id, reason=reason)
