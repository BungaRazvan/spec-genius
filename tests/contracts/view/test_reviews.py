import json
import re
import uuid

from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Tenant, TenantMembership, User
from contracts.models import (
    Contract,
    ContractComment,
    ContractField,
    ContractRecord,
    Party,
    ReviewInvite,
    ReviewParticipant,
)

SECRETS = ("SECRET-TECH", "SECRET-HOST", "SECRET-INTERNAL", "financial")


class ReviewTestCase(TestCase):
    def setUp(self):
        cache.clear()  # throttle counters
        self.owner = User.objects.create_user(
            username="owner", email="owner@example.com", password="pw-Owner-123"
        )
        self.tenant = Tenant.objects.create(name="Workspace", slug="workspace")
        TenantMembership.objects.create(
            tenant=self.tenant, user=self.owner, role=TenantMembership.Role.OWNER
        )
        self.party = Party.objects.create(
            tenant=self.tenant, name="Acme", code="ACME", party_type="sender"
        )
        self.contract = Contract.objects.create(
            tenant=self.tenant,
            party=self.party,
            created_by=self.owner,
            title="Claims",
            slug="claims",
            domain="general",
            direction=Contract.Direction.INGEST,
            version="1.0.0",
            format=Contract.Format.CSV,
            encoding="utf-8",
            delivery_method=Contract.DeliveryMethod.MANUAL_UPLOAD,
            delivery_config={"host": "SECRET-HOST"},
        )
        self.record = ContractRecord.objects.create(
            contract=self.contract, name="Default"
        )
        self.claim = ContractField.objects.create(
            record=self.record,
            name="claim_id",
            order=0,
            technical_note="SECRET-TECH",
            sensitivity="financial",
            validation_rules={"pattern": "C[0-9]+"},
        )
        self.amount = ContractField.objects.create(
            record=self.record, name="amount", order=1, field_type="decimal"
        )
        self.team = APIClient()
        self.team.force_login(self.owner)
        self.url = f"/api/contracts/{self.contract.id}"

    # helpers -------------------------------------------------------------

    def open_review(self):
        response = self.team.post(f"{self.url}/review/")
        self.assertEqual(response.status_code, 201, response.data)

    def invite(self, email="pat@acme.test"):
        response = self.team.post(
            f"{self.url}/review/invites/", {"email": email, "name": "Pat"}
        )
        self.assertEqual(response.status_code, 201, response.data)

        return response.data["link"].split("#")[1]

    def code(self):
        return re.search(r"\b(\d{6})\b", mail.outbox[-1].body)[1]

    def join(self, email="pat@acme.test"):
        token = self.invite(email)
        client = APIClient()
        client.post("/api/portal/invites/open/", {"token": token})
        response = client.post(
            "/api/portal/invites/verify/", {"token": token, "code": self.code()}
        )
        self.assertEqual(response.status_code, 200, response.data)
        client.credentials(HTTP_X_PORTAL_TOKEN=response.data["session_token"])
        self.review_id = response.data["review_id"]
        self.portal = f"/api/portal/reviews/{self.review_id}"

        return client

    def start(self):
        self.open_review()
        return self.join()

    def view(self, client):
        response = client.get(f"{self.portal}/")
        self.assertEqual(response.status_code, 200, response.data)

        return response.data

    def edit(self, client, change):
        """Applies `change` to the client's view of the records and saves it."""
        data = self.view(client)
        contract = (data["proposal"] or data)["contract"]
        records = json.loads(json.dumps(contract["records"]))
        change(records)

        response = client.put(
            f"{self.portal}/proposal/", {"records": records}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.data)

        return response.data

    def submit(self, client):
        response = client.post(f"{self.portal}/proposal/submit/")
        self.assertEqual(response.status_code, 200, response.data)

    def changes(self):
        data = self.team.get(f"{self.url}/review/").data

        return {c["scope"]: c for c in data["review"]["proposal"]["changes"]}

    def decide(self, change, decision="accepted"):
        return self.team.post(
            f"{self.url}/review/decisions/",
            {
                "key": change["key"],
                "value_hash": change["value_hash"],
                "decision": decision,
            },
        )

    def approve_both(self, client):
        for actor, url in ((self.team, f"{self.url}/review"), (client, self.portal)):
            seen = self.team.get(f"{self.url}/review/").data["review"]["content_hash"]
            response = actor.post(f"{url}/approval/", {"content_hash": seen})
            self.assertEqual(response.status_code, 200, response.data)


class InviteTests(ReviewTestCase):
    def setUp(self):
        super().setUp()
        self.open_review()

    def verify(self, token, code):
        return APIClient().post(
            "/api/portal/invites/verify/", {"token": token, "code": code}
        )

    def test_guest_gets_no_password_and_no_workspace(self):
        client = self.join()
        guest = User.objects.get(email="pat@acme.test")

        self.assertFalse(guest.has_usable_password())
        self.assertFalse(guest.memberships.exists())

        for url in (
            "/api/contracts/",
            f"{self.url}/",
            f"{self.url}/review/",
            f"{self.url}/comments/",
            "/api/contracts/parties/",
            "/api/accounts/me/",
        ):
            self.assertIn(client.get(url).status_code, (401, 403), url)

    def test_code_works_once(self):
        token = self.invite()
        APIClient().post("/api/portal/invites/open/", {"token": token})
        code = self.code()

        self.assertEqual(self.verify(token, code).status_code, 200)
        self.assertEqual(self.verify(token, code).status_code, 400)

    def test_expired_and_replaced_links_fail(self):
        first = self.invite()
        second = self.invite()

        for token in (first, "nonsense"):
            response = APIClient().post("/api/portal/invites/open/", {"token": token})
            self.assertEqual(response.status_code, 400)

        ReviewInvite.objects.update(expires_at="2000-01-01T00:00:00Z")
        response = APIClient().post("/api/portal/invites/open/", {"token": second})
        self.assertEqual(response.status_code, 400)

    def test_wrong_codes_disable_the_link(self):
        token = self.invite()
        APIClient().post("/api/portal/invites/open/", {"token": token})
        code = self.code()
        wrong = "000000" if code != "000000" else "111111"

        for _ in range(10):
            self.assertEqual(self.verify(token, wrong).status_code, 400)

        self.assertEqual(self.verify(token, code).status_code, 400)

    def test_revoking_cuts_off_a_signed_in_client(self):
        client = self.join()
        participant = self.team.get(f"{self.url}/review/").data["review"][
            "participants"
        ][0]

        self.team.delete(f"{self.url}/review/participants/{participant['id']}/")

        self.assertEqual(client.get(f"{self.portal}/").status_code, 404)

    def test_existing_account_must_sign_in(self):
        other = User.objects.create_user(
            username="sam", email="sam@acme.test", password="pw-Sam-12345"
        )
        token = self.invite("sam@acme.test")
        anonymous = APIClient()
        response = anonymous.post("/api/portal/invites/open/", {"token": token})

        self.assertTrue(response.data["requires_login"])
        self.assertEqual(self.verify(token, "000000").status_code, 403)

        signed_in = APIClient()
        signed_in.force_login(other)
        signed_in.post("/api/portal/invites/open/", {"token": token})
        response = signed_in.post(
            "/api/portal/invites/verify/", {"token": token, "code": self.code()}
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertIsNone(response.data["session_token"])
        url = f"/api/portal/reviews/{response.data['review_id']}/"
        self.assertEqual(signed_in.get(url).status_code, 200)

    def test_guest_can_create_an_account(self):
        client = self.join()
        response = client.post("/api/portal/account/", {"password": "Tr1cky-pass-99"})

        self.assertEqual(response.status_code, 201, response.data)
        self.assertTrue(
            User.objects.get(email="pat@acme.test").check_password("Tr1cky-pass-99")
        )
        # The guest session ends; they sign in from now on.
        self.assertEqual(client.get(f"{self.portal}/").status_code, 401)

    def test_members_cannot_be_invited(self):
        response = self.team.post(
            f"{self.url}/review/invites/", {"email": "owner@example.com"}
        )

        self.assertEqual(response.status_code, 400)


class PortalIsolationTests(ReviewTestCase):
    def test_other_reviews_are_not_visible(self):
        client = self.start()
        first = self.portal
        self.contract = Contract.objects.create(
            tenant=self.tenant,
            party=self.party,
            title="Other",
            domain="general",
            direction="ingest",
            version="1",
            format="csv",
            encoding="utf-8",
            delivery_method="manual_upload",
        )
        self.url = f"/api/contracts/{self.contract.id}"
        self.open_review()
        other = self.team.get(f"{self.url}/review/").data["review"]["id"]

        self.assertEqual(client.get(f"{first}/").status_code, 200)
        self.assertEqual(client.get(f"/api/portal/reviews/{other}/").status_code, 404)
        self.assertEqual(len(client.get("/api/portal/reviews/").data["reviews"]), 1)

    def test_internal_details_never_reach_the_client(self):
        ContractComment.objects.create(
            version_family=self.contract.version_family,
            field_lineage=self.claim.lineage_id,
            body="SECRET-INTERNAL",
            author=self.owner,
        )
        client = self.start()

        self.edit(client, lambda r: r[0]["fields"].pop(0))
        upload = SimpleUploadedFile("claims.csv", b"claim_id,amount\nx,y\n")
        report = client.post(
            f"{self.portal}/validate-file/", {"file": upload, "version": "draft"}
        )
        seen = json.dumps(
            [
                self.view(client),
                client.get(f"{self.portal}/comments/").data,
                report.data,
            ],
            default=str,
        )

        for secret in SECRETS:
            self.assertNotIn(secret, seen)

    def test_client_cannot_set_hidden_attributes(self):
        client = self.start()

        def sneak(records):
            records[0]["fields"][0].update(
                technical_note="mine", sensitivity="phi", business_note="note"
            )

        data = self.edit(client, sneak)
        self.submit(client)
        self.decide(self.changes()["business_note"])
        self.claim.refresh_from_db()

        self.assertEqual(len(data["proposal"]["changes"]), 1)
        self.assertEqual(self.claim.technical_note, "SECRET-TECH")
        self.assertEqual(self.claim.sensitivity, "financial")

    def test_copies_stay_out_of_the_workspace(self):
        client = self.start()
        self.edit(client, lambda r: r[0]["fields"][1].update(name="total"))

        self.assertEqual(len(self.team.get("/api/contracts/").data), 1)
        party = self.team.get("/api/contracts/parties/").data[0]
        self.assertEqual(party["contract_count"], 1)
        copy = Contract.objects.filter(kind="proposal").get()
        self.assertEqual(self.team.get(f"/api/contracts/{copy.id}/").status_code, 404)

    def test_new_patterns_are_not_run(self):
        client = self.start()
        self.edit(
            client,
            lambda r: r[0]["fields"][0].update(validation_rules={"pattern": "(a+)+$"}),
        )
        upload = SimpleUploadedFile(
            "claims.csv", b"claim_id,amount\n" + b"a" * 40 + b"!,1\n"
        )
        response = client.post(
            f"{self.portal}/validate-file/", {"file": upload, "version": "mine"}
        )

        self.assertEqual(response.status_code, 200, response.data)
        messages = " ".join(f["message"] for f in response.data["findings"])
        self.assertIn("once the team accepts", messages)
        self.assertNotIn("(a+)+$", messages)


class MergeTests(ReviewTestCase):
    def setUp(self):
        super().setUp()
        self.guest = self.start()

    def names(self):
        return list(
            ContractField.objects.filter(record=self.record).values_list(
                "name", flat=True
            )
        )

    def test_changes_are_accepted_one_by_one(self):
        def change(records):
            fields = records[0]["fields"]
            fields[1].update(name="total", order=0)
            fields[0]["order"] = 2
            fields.append({"name": "currency", "field_type": "string", "order": 1})

        self.edit(self.guest, change)
        self.submit(self.guest)
        changes = self.changes()

        self.assertEqual(set(changes), {"field_renamed", "field_added", "field_order"})
        self.assertEqual(self.names(), ["claim_id", "amount"])

        for scope in ("field_renamed", "field_added", "field_order"):
            response = self.decide(self.changes()[scope])
            self.assertEqual(response.status_code, 200, response.data)

        self.assertEqual(self.names(), ["total", "currency", "claim_id"])

    def test_declined_change_leaves_the_draft_alone(self):
        self.edit(self.guest, lambda r: r[0]["fields"].pop())
        self.submit(self.guest)

        response = self.decide(self.changes()["field_removed"], "declined")

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(self.names(), ["claim_id", "amount"])
        decided = self.view(self.guest)["decided"]
        self.assertEqual(decided[0]["status"], "declined")

    def test_edit_by_both_sides_is_a_conflict(self):
        self.edit(self.guest, lambda r: r[0]["fields"][1].update(field_type="integer"))
        self.submit(self.guest)
        self.amount.field_type = "string"
        self.amount.save()

        change = self.changes()["field_type"]

        self.assertEqual(change["status"], "conflict")
        self.assertEqual(self.decide(change).status_code, 200)
        self.amount.refresh_from_db()
        self.assertEqual(self.amount.field_type, "integer")

    def test_unsent_changes_cannot_be_decided(self):
        data = self.edit(self.guest, lambda r: r[0]["fields"].pop())
        change = data["proposal"]["changes"][0]

        self.assertIsNone(
            self.team.get(f"{self.url}/review/").data["review"]["proposal"]
        )
        self.assertEqual(self.decide(change).status_code, 400)


class SignOffTests(ReviewTestCase):
    def setUp(self):
        super().setUp()
        self.guest = self.start()

    def test_publishing_needs_both_sides_by_either_route(self):
        for response in (
            self.team.post(f"{self.url}/publish/"),
            self.team.patch(f"{self.url}/", {"status": "active"}, format="json"),
        ):
            self.assertEqual(response.status_code, 400, response.data)

        self.approve_both(self.guest)
        response = self.team.post(f"{self.url}/publish/")

        self.assertEqual(response.status_code, 200, response.data)

    def test_an_edit_makes_approvals_stale(self):
        self.approve_both(self.guest)
        self.amount.name = "total"
        self.amount.save()

        state = self.view(self.guest)["approvals"]

        self.assertFalse(state["client"]["current"])
        self.assertEqual(self.team.post(f"{self.url}/publish/").status_code, 400)

    def test_stale_hash_cannot_be_approved(self):
        seen = self.view(self.guest)["content_hash"]
        self.amount.name = "total"
        self.amount.save()

        response = self.guest.post(f"{self.portal}/approval/", {"content_hash": seen})

        self.assertEqual(response.status_code, 400)

    def test_signed_off_version_cannot_be_edited(self):
        self.approve_both(self.guest)
        self.team.post(f"{self.url}/publish/")

        response = self.team.patch(f"{self.url}/", {"title": "Changed"}, format="json")

        self.assertEqual(response.status_code, 400)
        self.contract.refresh_from_db()
        self.assertEqual(self.contract.title, "Claims")

    def test_admin_can_override_with_a_reason(self):
        response = self.team.post(
            f"{self.url}/publish/", {"override_reason": "Agreed by phone"}
        )

        self.assertEqual(response.status_code, 200, response.data)


class CommentTests(ReviewTestCase):
    def test_notes_survive_a_new_version_and_field_removal(self):
        notes = f"/api/contracts/fields/{self.claim.id}/notes/"
        self.team.post(notes, {"body": "keep me"})
        new = self.team.post(f"{self.url}/new-version/", {"version": "2"}).data
        copy = new["records"][0]["fields"][0]

        response = self.team.get(f"/api/contracts/fields/{copy['id']}/notes/")
        self.assertEqual([c["body"] for c in response.data], ["keep me"])

        self.claim.delete()
        self.assertEqual(ContractComment.objects.count(), 1)

    def test_shared_comments_reach_both_sides(self):
        client = self.start()
        client.post(
            f"{self.portal}/comments/",
            {"body": "from client", "field_lineage": str(self.claim.lineage_id)},
        )
        self.team.post(
            f"{self.url}/comments/", {"body": "answer", "visibility": "shared"}
        )
        self.team.post(f"{self.url}/comments/", {"body": "just us"})

        seen = [c["body"] for c in client.get(f"{self.portal}/comments/").data]
        team = self.team.get(f"{self.url}/comments/").data

        self.assertEqual(seen, ["from client", "answer"])
        self.assertEqual(len(team), 3)
        self.assertTrue(team[0]["from_client"])


class ReviewCommentTests(ReviewTestCase):
    def post_team(self, visibility="internal"):
        response = self.team.post(
            f"{self.url}/comments/", {"body": "Note", "visibility": visibility}
        )
        self.assertEqual(response.status_code, 201, response.data)

        return response.data["id"]

    def test_team_resolves_and_reopens_a_comment(self):
        url = f"{self.url}/comments/{self.post_team()}/"

        self.assertEqual(
            self.team.patch(url, {"resolved": True}, format="json").status_code, 204
        )
        self.assertIsNotNone(ContractComment.objects.get().resolved_at)
        self.team.patch(url, {"resolved": False}, format="json")
        self.assertIsNone(ContractComment.objects.get().resolved_at)
        self.assertEqual(
            self.team.patch(url, {"resolved": "yes"}, format="json").status_code, 400
        )

    def test_only_the_author_deletes_a_comment(self):
        client = self.start()
        response = client.post(f"{self.portal}/comments/", {"body": "From client"})
        theirs = f"{self.url}/comments/{response.data['id']}/"
        mine = f"{self.url}/comments/{self.post_team()}/"

        self.assertEqual(self.team.delete(theirs).status_code, 403)
        self.assertEqual(self.team.delete(mine).status_code, 204)
        self.assertEqual(ContractComment.objects.count(), 1)

    def test_a_comment_is_only_reached_through_its_own_contract(self):
        comment = self.post_team()
        other = Contract.objects.get(pk=self.contract.pk)
        other.pk, other.slug, other.title = None, "other", "Other"
        other.version_family = uuid.uuid4()
        other.save()

        response = self.team.delete(f"/api/contracts/{other.pk}/comments/{comment}/")

        self.assertEqual(response.status_code, 404)

    def test_each_side_is_emailed_about_the_other(self):
        client = self.start()
        mail.outbox.clear()

        with self.captureOnCommitCallbacks(execute=True):
            client.post(f"{self.portal}/comments/", {"body": "SECRET-BODY"})
            client.post(f"{self.portal}/comments/", {"body": "Again"})
            self.post_team()
            self.post_team("shared")

        self.assertEqual(
            [message.to for message in mail.outbox],
            [["owner@example.com"], ["pat@acme.test"]],
        )
        self.assertNotIn("SECRET-BODY", mail.outbox[0].body)


class ReviewWithoutPartyTests(ReviewTestCase):
    def test_a_client_is_invited_and_joins(self):
        Contract.objects.filter(pk=self.contract.pk).update(party=None)

        client = self.start()

        self.assertIsNone(self.view(client)["contract"]["party_name"])

    def test_linking_a_party_later_keeps_one_participant(self):
        Contract.objects.filter(pk=self.contract.pk).update(party=None)
        self.open_review()
        self.invite()
        Contract.objects.filter(pk=self.contract.pk).update(party=self.party)

        self.invite()

        self.assertEqual(ReviewParticipant.objects.count(), 1)


class ReviewTeamworkTests(ReviewTestCase):
    def comment(self, client, url, **data):
        response = client.post(url, {"body": "Text", **data}, format="json")
        self.assertEqual(response.status_code, 201, response.data)

        return response.data

    def teammate(self):
        user = User.objects.create_user(
            username="mate", email="mate@example.com", password="pw-Mate-123"
        )
        TenantMembership.objects.create(
            tenant=self.tenant, user=user, role=TenantMembership.Role.EDITOR
        )

        return user

    def state(self):
        return self.team.get(f"{self.url}/review/").data["review"]

    def test_replies_stay_in_one_thread_with_its_audience(self):
        client = self.start()
        url = f"{self.url}/comments/"
        internal = self.comment(self.team, url)
        reply = self.comment(self.team, url, parent=internal["id"], visibility="shared")
        nested = self.comment(self.team, url, parent=reply["id"])

        self.assertEqual(reply["visibility"], "internal")
        self.assertEqual(str(nested["parent"]), internal["id"])
        # A client cannot reply into, or learn about, a team thread.
        response = client.post(
            f"{self.portal}/comments/", {"body": "Hi", "parent": internal["id"]}
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(client.get(f"{self.portal}/comments/").data, [])

    def test_a_thread_with_other_peoples_replies_is_not_deleted(self):
        client = self.start()
        mine = self.comment(self.team, f"{self.url}/comments/", visibility="shared")
        self.comment(client, f"{self.portal}/comments/", parent=mine["id"])

        response = self.team.delete(f"{self.url}/comments/{mine['id']}/")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(ContractComment.objects.count(), 2)

    def test_waiting_on_follows_whose_turn_it_is(self):
        self.open_review()
        self.assertEqual(self.state()["waiting_on"], "team")

        client = self.join()
        self.assertEqual(self.state()["waiting_on"], "client")

        question = self.comment(client, f"{self.portal}/comments/")
        self.assertEqual(self.state()["waiting_on"], "team")

        self.comment(self.team, f"{self.url}/comments/", parent=question["id"])
        self.assertEqual(self.state()["waiting_on"], "client")

    def test_the_owner_can_be_handed_to_a_teammate(self):
        mate = self.teammate()
        self.open_review()
        self.assertEqual(self.state()["owner"], str(self.owner.pk))
        url = f"{self.url}/review/"

        response = self.team.patch(url, {"owner": str(mate.pk)}, format="json")

        self.assertEqual(response.data["review"]["owner"], str(mate.pk))
        outsider = User.objects.create_user(
            username="out", email="out@example.com", password="pw-Out-12345"
        )
        response = self.team.patch(url, {"owner": str(outsider.pk)}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_a_mention_emails_only_members(self):
        mate = self.teammate()
        outsider = User.objects.create_user(
            username="out", email="out@example.com", password="pw-Out-12345"
        )

        with self.captureOnCommitCallbacks(execute=True):
            self.comment(
                self.team,
                f"{self.url}/comments/",
                mentions=[str(mate.pk), str(outsider.pk), str(self.owner.pk)],
            )

        self.assertEqual([item.to for item in mail.outbox], [["mate@example.com"]])

    def test_the_overview_lists_open_reviews(self):
        self.open_review()

        response = self.team.get("/api/contracts/reviews/")

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(
            [(item["title"], item["waiting_on"]) for item in response.data],
            [("Claims", "team")],
        )
