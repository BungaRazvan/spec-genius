import random
import re

from django.test import SimpleTestCase
from faker import Faker

from contracts.services.field_rules import check_value
from contracts.services.file_generation.guess import guess_source
from contracts.services.file_generation.patterns import from_pattern
from contracts.services.file_generation.values import valid_value
from contracts.services.file_layout import Column


def make(name, field_type="string", rules=None, sample=None, count=20):
    column = Column(
        name=name,
        path=name,
        field_type=field_type,
        nullable=False,
        rules=rules or {},
        sample_config=sample or {},
    )
    rng, fake = random.Random(1), Faker("en_GB")
    fake.seed_instance(1)
    values = []

    for _ in range(count):
        value, warning = valid_value(column, rng, fake, "text")
        assert warning is None, warning
        assert check_value(column, value) is None, (name, value)
        values.append(value)

    return values


class NameTests(SimpleTestCase):
    def test_column_names_are_recognised_in_any_style(self):
        expected = {
            "customerEmail": "email",
            "policy_holder_first_name": "first_name",
            "Claimant Name": "name",
            "billing_address_line1": "street_address",
            "HomeCity": "city",
            "mobile_number": "phone_number",
            "country_code": "country_code",
            "sort_code": "digits:##-##-##",
            "vendor_name": "company",
        }

        for name, source in expected.items():
            self.assertEqual(guess_source(name), source, name)

    def test_names_that_only_look_similar_are_left_alone(self):
        for name in ("file_name", "product_name", "address_id", "email_status"):
            self.assertIsNone(guess_source(name), name)


class RuleTests(SimpleTestCase):
    def test_names_respect_length_rules(self):
        values = make("full_name", rules={"max_length": 12, "min_length": 6})

        self.assertGreater(len(set(values)), 10)

    def test_patterns_produce_varied_matching_values(self):
        for pattern in (r"CLM-\d{6}", r"^[A-Z]{2}\d{3}(-X)?$", r"(AB|CD)_[0-9a-f]+"):
            values = make("claim_ref", rules={"pattern": pattern})

            self.assertTrue(all(re.fullmatch(pattern, v) for v in values))
            self.assertGreater(len(set(values)), 10, pattern)

    def test_a_pattern_beats_a_name_guess_it_does_not_fit(self):
        values = make("email", rules={"pattern": r"[a-z]{5}@acme\.com"})

        self.assertTrue(all(v.endswith("@acme.com") for v in values))

    def test_an_example_gives_the_shape_unless_it_is_pinned(self):
        self.assertGreater(len(set(make("ref", sample={"value": "INV-0042"}))), 10)
        pinned = make("email", sample={"value": "a@b.com", "provider": "example"})

        self.assertEqual(set(pinned), {"a@b.com"})

    def test_names_guide_numbers_and_dates(self):
        self.assertTrue(all(18 <= v <= 90 for v in make("age", "integer")))
        born = make("date_of_birth", "date")

        self.assertTrue(all(v < "2008" for v in born))

    def test_patterns_too_large_to_follow_are_refused(self):
        rng = random.Random(1)

        self.assertIsNone(from_pattern("a{100000}", rng))
        self.assertIsNone(from_pattern("((a{50}){50}){50}", rng))
        self.assertIsNone(from_pattern("(unclosed", rng))
