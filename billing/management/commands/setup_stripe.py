"""Makes the two prices and the customer portal settings in Stripe.

Safe to run again: prices are found by lookup key. Stripe prices cannot be
edited, so a new amount makes a new price and moves the key to it. People
already subscribed keep paying what they did.
"""

import stripe
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

PLANS = {
    "personal": ("Spec Genius Personal", "specgenius_personal_monthly"),
    "team": ("Spec Genius Team (per member)", "specgenius_team_monthly"),
}


class Command(BaseCommand):
    help = "Create the Personal and Team prices in Stripe and print the settings."

    def add_arguments(self, parser):
        parser.add_argument("--personal", type=int, default=600, help="pence a month")
        parser.add_argument("--team", type=int, default=1800, help="pence a member a month")
        parser.add_argument("--currency", default="gbp")
        parser.add_argument("--live", action="store_true", help="allow a live key")

    def handle(self, *args, **options):
        key = settings.STRIPE_SECRET_KEY

        if not key:
            raise CommandError("Put STRIPE_SECRET_KEY in .env first.")

        if not key.startswith(("sk_test_", "rk_test_")) and not options["live"]:
            raise CommandError("That is not a test key. Add --live if you mean it.")

        ids = {
            name: self._price(key, name, options[name], options["currency"])
            for name in PLANS
        }
        self.stdout.write("\nAdd these to .env:\n")
        self.stdout.write(f"STRIPE_PERSONAL_PRICE_ID={ids['personal']}")
        self.stdout.write(f"STRIPE_TEAM_PRICE_ID={ids['team']}")
        self.stdout.write(f"STRIPE_PORTAL_CONFIG_ID={self._portal(key)}")

    def _price(self, key, name, amount, currency):
        title, lookup = PLANS[name]
        found = stripe.Price.list(api_key=key, lookup_keys=[lookup])["data"]

        if found:
            price = found[0]

            if price["unit_amount"] == amount and price["currency"] == currency:
                return price["id"]

        product = (
            {"product": found[0]["product"]}
            if found
            else {"product_data": {"name": title}}
        )

        return stripe.Price.create(
            api_key=key,
            unit_amount=amount,
            currency=currency,
            recurring={"interval": "month"},
            lookup_key=lookup,
            transfer_lookup_key=True,
            **product,
        )["id"]

    def _portal(self, key):
        for config in stripe.billing_portal.Configuration.list(
            api_key=key, active=True, limit=100
        )["data"]:
            if dict(config["metadata"] or {}).get("app") == "spec-genius":
                return config["id"]

        # Plans and member numbers are changed in the app, which checks them.
        return stripe.billing_portal.Configuration.create(
            api_key=key,
            features={
                "payment_method_update": {"enabled": True},
                "invoice_history": {"enabled": True},
                "subscription_cancel": {"enabled": True, "mode": "at_period_end"},
            },
            business_profile={"headline": "Spec Genius billing"},
            metadata={"app": "spec-genius"},
        )["id"]
