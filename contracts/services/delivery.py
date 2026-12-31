"""Putting a partner's delivery method onto a contract."""

from contracts.models import Contract, DeliveryProfile

# What is copied. The copy is what was agreed: editing the partner's profile later
# leaves the contract as it was.
CONNECTION = ("method", "host", "port", "path", "url", "bucket")


def snapshot(profile: DeliveryProfile) -> dict:
    values = {name: getattr(profile, name) for name in CONNECTION}

    return {
        "profile_id": str(profile.id),
        "profile_name": profile.name,
        "party_id": str(profile.party_id),
        **{name: value for name, value in values.items() if value},
    }


def apply(contract: Contract, profile: DeliveryProfile | None) -> None:
    fields = ["delivery_config"]
    contract.delivery_config = snapshot(profile) if profile else {}

    if profile:
        contract.delivery_method = profile.method
        fields.append("delivery_method")

    contract.save(update_fields=fields)


def read(contract: Contract) -> dict:
    profiles = (
        DeliveryProfile.objects.filter(party_id=contract.party_id)
        if contract.party_id
        else DeliveryProfile.objects.none()
    )

    return {
        "revision": contract.revision,
        "profile": contract.delivery_config,
        "options": [
            {"id": str(item.id), "name": item.name, "method": item.method}
            for item in profiles
        ],
    }
