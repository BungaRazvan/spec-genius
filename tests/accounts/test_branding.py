from django.test import TestCase
from rest_framework.exceptions import ValidationError

from accounts.branding import public_branding, validate_branding
from accounts.models.tenant import Tenant


class BrandingTests(TestCase):
    def test_rejects_anything_but_a_hex_color(self):
        with self.assertRaises(ValidationError):
            validate_branding({"primary_color": "red; background: url(x)"})

        self.assertEqual(
            validate_branding({"primary_color": "#0ea5e9"}),
            {"primary_color": "#0ea5e9"},
        )

    def test_only_a_plan_with_branding_shows_it(self):
        branding = {"primary_color": "#0ea5e9", "custom_domain": "x.example.com"}
        team = Tenant.objects.create(
            name="Team",
            account_type=Tenant.AccountType.ENTERPRISE,
            branding=branding,
        )
        solo = Tenant.objects.create(name="Solo", branding=branding)

        self.assertEqual(
            public_branding(team),
            {"primary_color": "#0ea5e9", "logo_initials": "", "portal_footer": ""},
        )
        self.assertIsNone(public_branding(solo))
