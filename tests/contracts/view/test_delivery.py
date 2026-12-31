from datetime import datetime, timezone

from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from accounts.models import Role, Team, Tenant, TenantMembership, User
from contracts.models import (
    Contract,
    ContractRecord,
    ContractSchedule,
    DeliveryProfile,
    Party,
)
from contracts.services import calendar, versioning
from contracts.services.snapshots import content_hash, load
from contracts.views import ContractViewSet, PartyViewSet

SFTP = {"name": "Shop SFTP", "method": "sftp_pull", "host": "files.shop.example"}


class DeliveryTestCase(TestCase):
    def setUp(self):
        self.tenant = Tenant.objects.create(
            name="Acme", slug="acme", account_type=Tenant.AccountType.ENTERPRISE
        )
        self.factory = APIRequestFactory()
        self.editor = self.make_user("editor")
        self.party = Party.objects.create(
            tenant=self.tenant, name="Shop", code="SHOP", party_type="sender"
        )
        self.contract = self.make_contract("orders")

    def make_contract(self, slug, **values):
        contract = Contract.objects.create(
            **{
                "tenant": self.tenant,
                "party": self.party,
                "title": slug.title(),
                "slug": slug,
                "domain": "general",
                "direction": "ingest",
                "version": "1.0.0",
                "format": "csv",
                "encoding": "utf-8",
                "delivery_method": "manual_upload",
                **values,
            }
        )
        ContractRecord.objects.create(contract=contract, name="Default")

        return contract

    def make_user(self, name, role="editor", custom_role=None, tenant=None):
        user = User.objects.create_user(
            username=name, email=f"{name}@example.com", password="password"
        )
        TenantMembership.objects.create(
            tenant=tenant or self.tenant,
            user=user,
            role=role,
            custom_role=custom_role,
        )

        return user

    def custom(self, name, *permissions):
        role = Role.objects.create(
            tenant=self.tenant,
            name=name,
            permissions=["accounts.edit_content", *permissions],
        )

        return self.make_user(name, custom_role=role)

    def send(self, view, method, path, user, data=None, tenant=None, **kwargs):
        request = getattr(self.factory, method)(
            path, data, format=None if method == "get" else "json"
        )
        force_authenticate(request, user=user or self.editor)
        request.tenant = tenant or self.tenant

        return view(request, **kwargs)

    def profiles(self, method="get", user=None, data=None, profile=None, tenant=None):
        action = "delivery_profile" if profile else "delivery_profiles"
        kwargs = {"pk": str(self.party.id)}

        if profile:
            kwargs["profile_id"] = str(profile)

        view = PartyViewSet.as_view({method: action})

        return self.send(view, method, "/", user, data, tenant, **kwargs)

    def on_contract(self, method="get", user=None, profile=None, contract=None, **data):
        contract = contract or self.contract

        if method == "put":
            contract.refresh_from_db()
            data = {"profile_id": profile, "revision": contract.revision, **data}

        view = ContractViewSet.as_view({method: "delivery_profile"})

        return self.send(view, method, "/", user, data, pk=str(contract.id))


class DeliveryProfileTests(DeliveryTestCase):
    def test_add_change_and_delete(self):
        created = self.profiles("post", data=SFTP)
        self.assertEqual(created.status_code, 201, created.data)
        profile = created.data["id"]
        self.assertEqual(len(self.profiles().data), 1)
        self.assertEqual(self.profiles("post", data=SFTP).status_code, 400)

        changed = self.profiles("patch", data={"port": 22}, profile=profile)
        self.assertEqual(changed.data["port"], 22)
        self.assertEqual(self.profiles("delete", profile=profile).status_code, 204)
        self.assertEqual(self.profiles().data, [])

    def test_refuses_secrets(self):
        for extra in (
            {"host": "me:hunter2@files.example"},
            {"url": "https://me:hunter2@api.example/in"},
            {"url": "https://api.example/in?api_key=abc"},
            {"url": "https://s3.example/x?X-Amz-Signature=abc"},
            {"url": "not an address"},
        ):
            response = self.profiles("post", data={**SFTP, **extra})
            self.assertEqual(response.status_code, 400, extra)

        self.assertFalse(DeliveryProfile.objects.exists())

    def test_choosing_copies_the_details(self):
        profile = self.profiles("post", data={**SFTP, "notes": "ask Sam"}).data["id"]
        response = self.on_contract("put", profile=profile)
        self.assertEqual(response.status_code, 200, response.data)
        self.contract.refresh_from_db()
        self.assertEqual(self.contract.delivery_method, "sftp_pull")
        copy = self.contract.delivery_config
        self.assertEqual(copy["host"], "files.shop.example")
        self.assertNotIn("notes", copy)

        self.contract.status = "active"
        self.contract.save()
        signed = content_hash(self.contract)
        self.profiles("patch", data={"host": "new.example"}, profile=profile)
        self.contract.refresh_from_db()
        self.assertEqual(self.contract.delivery_config, copy)
        self.assertEqual(content_hash(self.contract), signed)
        self.assertEqual(self.on_contract("put").status_code, 400)

    def test_only_the_partners_own_profiles(self):
        other = Party.objects.create(
            tenant=self.tenant, name="B", code="B", party_type="sender"
        )
        profile = DeliveryProfile.objects.create(party=other, name="x", method="api")

        for value in (str(profile.id), "nonsense"):
            self.assertEqual(self.on_contract("put", profile=value).status_code, 400)

    def test_stale_copy_and_clearing(self):
        profile = self.profiles("post", data=SFTP).data["id"]
        self.assertEqual(
            self.on_contract("put", profile=profile, revision=99).status_code, 409
        )
        self.on_contract("put", profile=profile)
        self.assertEqual(self.on_contract("put").data["profile"], {})

    def test_shown_in_diff_and_contract_only_with_permission(self):
        profile = self.profiles("post", data=SFTP).data["id"]
        base = versioning.duplicate_contract(
            load(self.contract.pk),
            title="Orders",
            version="0",
            created_by=self.editor,
            version_family=self.contract.version_family,
        )
        self.on_contract("put", profile=profile)
        copy = versioning.duplicate_contract(
            load(self.contract.pk),
            title="Orders",
            version="2",
            created_by=self.editor,
            version_family=self.contract.version_family,
        )
        self.assertEqual(copy.delivery_config["profile_name"], "Shop SFTP")

        def look(user):
            path = f"/?against={base.id}"
            pk = str(self.contract.id)
            diff = self.send(
                ContractViewSet.as_view({"get": "diff"}), "get", path, user, pk=pk
            )
            detail = self.send(
                ContractViewSet.as_view({"get": "retrieve"}), "get", "/", user, pk=pk
            )

            return (
                "delivery_config" in {item["scope"] for item in diff.data["changes"]},
                bool(detail.data["delivery_config"]),
            )

        self.assertEqual(look(self.editor), (True, True))
        self.assertEqual(
            look(self.custom("limited", "contracts.view_diff")), (False, False)
        )

    def statuses(self, user):
        return [
            self.profiles(user=user).status_code,
            self.profiles("post", user=user, data={**SFTP, "name": user.name or "n"})
            .status_code,
            self.on_contract(user=user).status_code,
            self.on_contract("put", user=user).status_code,
        ]

    def test_roles_custom_roles_and_flag(self):
        self.assertEqual(self.statuses(self.editor), [200, 201, 200, 200])
        viewer = self.make_user("viewer", "viewer")
        self.assertEqual(self.statuses(viewer), [200, 403, 200, 403])
        none = self.custom("none", "contracts.view_contract")
        self.assertEqual(self.statuses(none), [403, 403, 403, 403])
        reader = self.custom("reader", "contracts.view_delivery_profiles")
        self.assertEqual(self.statuses(reader)[:3], [200, 403, 200])

        self.tenant.feature_flags = {"delivery_profiles": False}
        self.tenant.save()
        self.assertEqual(self.statuses(self.editor), [403, 403, 403, 403])

    def test_other_workspaces_and_teams(self):
        other = Tenant.objects.create(name="Other", slug="other")
        outsider = self.make_user("outsider", "owner", tenant=other)
        self.assertEqual(
            self.profiles(user=outsider, tenant=other).status_code, 404
        )

        self.contract.team = Team.objects.create(tenant=self.tenant, name="T")
        self.contract.save()
        self.assertEqual(self.on_contract().status_code, 404)


class CalendarTests(DeliveryTestCase):
    def setUp(self):
        super().setUp()
        self.contract.status = "active"
        self.contract.save()

    def schedule(self, contract=None, **values):
        return ContractSchedule.objects.create(
            contract=contract or self.contract,
            **{"name": "s", "cadence": "daily", "timezone": "UTC", **values},
        )

    def runs(self, start, end, **values):
        schedule = ContractSchedule(**{"timezone": "UTC", **values})
        bounds = (
            datetime.fromisoformat(value).replace(tzinfo=timezone.utc)
            for value in (start, end)
        )

        return [
            run.strftime("%m-%d %H:%M")
            for run in calendar.occurrences(schedule, *bounds)
        ]

    def test_keeps_local_time_across_a_clock_change(self):
        found = self.runs(
            "2027-03-27",
            "2027-03-29",
            cadence="daily",
            timezone="Europe/London",
            schedule_config={"time": "06:00"},
        )
        self.assertEqual(found, ["03-27 06:00", "03-28 05:00"])

    def test_cadences(self):
        config = {"time": "09:30", "days_of_week": ["mon"], "day_of_month": 31}
        month = ("2027-02-01", "2027-03-01")
        self.assertEqual(
            self.runs(*month, cadence="monthly", schedule_config=config),
            ["02-28 09:30"],
        )
        self.assertEqual(
            len(self.runs(*month, cadence="weekly", schedule_config=config)), 4
        )
        self.assertEqual(
            len(self.runs(*month, cadence="hourly", schedule_config={})), 28 * 24
        )
        self.assertEqual(
            self.runs(
                "2027-02-01",
                "2027-02-03",
                cadence="cron",
                cron_expression="0 8 * * 2",
                schedule_config={},
            ),
            ["02-02 08:00"],
        )

    def test_says_why_a_schedule_cannot_be_placed(self):
        for values in (
            {"cadence": "daily"},
            {"cadence": "weekly", "schedule_config": {"time": "06:00"}},
            {"cadence": "monthly", "schedule_config": {"time": "06:00"}},
            {"cadence": "daily", "timezone": "Mars/Base"},
            {"cadence": "daily", "timezone": "../etc"},
            {"cadence": "cron", "cron_expression": "nope"},
            {"cadence": "cron", "cron_expression": "0 0 31 2 *"},
            {"cadence": "cron", "cron_expression": "* * * * *"},
        ):
            with self.assertRaises(calendar.Incomplete, msg=values):
                self.runs("2027-02-01", "2027-03-01", **values)

    def get(self, user=None, **params):
        view = ContractViewSet.as_view({"get": "calendar"})
        params = {"from": "2027-02-01", "days": 2, **params}

        return self.send(view, "get", "/", user, params)

    def titles(self, response):
        return sorted(
            item["title"]
            for day in response.data["days"]
            for item in day["deliveries"]
        )

    def test_days_follow_the_viewers_timezone(self):
        self.schedule(schedule_config={"time": "23:00"})
        response = self.get(tz="Asia/Tokyo", days=1)
        (day,) = response.data["days"]
        self.assertEqual(day["date"], "2027-02-01")
        self.assertEqual(day["deliveries"][0]["at"], "2027-01-31T23:00:00+00:00")
        self.assertEqual(self.get(tz="nowhere").status_code, 400)
        self.assertEqual(self.get(days=90).status_code, 400)

    def test_which_contracts_are_listed(self):
        self.schedule(schedule_config={"time": "06:00"})
        draft = self.make_contract("draft")
        self.schedule(draft, schedule_config={"time": "06:00"})
        hidden = self.make_contract(
            "hidden",
            status="active",
            team=Team.objects.create(tenant=self.tenant, name="T"),
        )
        self.schedule(hidden, schedule_config={"time": "06:00"})
        broken = self.make_contract("broken", status="active")
        self.schedule(broken)

        response = self.get(days=1)
        self.assertEqual(self.titles(response), ["Orders"])
        self.assertEqual(
            [item["title"] for item in response.data["incomplete"]], ["Broken"]
        )
        self.assertEqual(
            self.titles(self.get(days=1, drafts="true")), ["Draft", "Orders"]
        )

    def test_permission_flag_and_profile_names(self):
        self.contract.delivery_config = {"profile_name": "Shop SFTP"}
        self.contract.save()
        self.schedule(schedule_config={"time": "06:00"})

        def profile(user):
            return self.get(user=user).data["days"][0]["deliveries"][0]["profile_name"]

        self.assertEqual(profile(self.editor), "Shop SFTP")
        limited = self.custom("limited", "contracts.view_delivery_calendar")
        self.assertIsNone(profile(limited))
        none = self.custom("none", "contracts.view_contract")
        self.assertEqual(self.get(user=none).status_code, 403)

        self.tenant.feature_flags = {"delivery_calendar": False}
        self.tenant.save()
        self.assertEqual(self.get().status_code, 403)
