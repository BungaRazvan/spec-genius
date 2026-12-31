"""Which diagrams a client may see. The team turns each on for a review round."""

from accounts.features import has_feature
from contracts.services import data_model
from contracts.services.snapshots import load

# name: (switch on the review, permission to see it, workspace feature)
DIAGRAMS = {
    "data_model": ("show_data_model", "contracts.view_data_model", "data_model"),
    "workflow": ("show_workflow", "contracts.view_workflow", "workflow_designer"),
}


def state(review, contract, user) -> dict:
    return {
        "can_share": user.has_perm("contracts.share_diagrams", contract.tenant),
        **{
            name: {
                "shown": getattr(review, switch),
                "available": user.has_perm(permission, contract),
            }
            for name, (switch, permission, _) in DIAGRAMS.items()
        },
    }


def for_client(review) -> dict:
    """Checked on every request, so turning a feature off takes effect at once."""
    contract = review.contract
    shown = {
        name: getattr(review, switch)
        and has_feature(contract.tenant, "diagram_sharing")
        and has_feature(contract.tenant, feature)
        for name, (switch, _, feature) in DIAGRAMS.items()
    }
    records = (
        data_model.read(load(contract.pk))["records"] if shown["data_model"] else None
    )

    return {
        "data_model": {"records": records} if records is not None else None,
        "workflow": (contract.workflow or None) if shown["workflow"] else None,
    }
