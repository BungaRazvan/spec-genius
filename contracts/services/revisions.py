"""Refuses a save made from an out-of-date copy of a contract."""

from rest_framework.exceptions import APIException, ValidationError

from contracts.models import Contract


class StaleContract(APIException):
    status_code = 409
    default_code = "stale"
    default_detail = (
        "Someone else saved this contract after you opened it. Reload the page "
        "to get their version. Your unsaved changes will be lost."
    )


def check_revision(contract: Contract, seen) -> None:
    """Call inside the saving transaction; locks the contract until it ends.

    A client that sends no revision is not holding an editable copy, so it is
    let through.
    """
    current = (
        Contract.objects.select_for_update()
        .values_list("revision", flat=True)
        .get(pk=contract.pk)
    )

    if seen is None:
        return

    if not str(seen).isdigit():
        raise ValidationError({"revision": "Must be a whole number."})

    if int(seen) != current:
        raise StaleContract()
