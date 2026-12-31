"""Works out from a column's name what kind of data it holds."""

import re
from typing import Optional

PEOPLE = {
    "full", "customer", "client", "contact", "holder", "policyholder", "patient",
    "member", "employee", "claimant", "insured", "payee", "payer", "beneficiary",
    "applicant", "owner", "account", "person", "subscriber", "debtor", "creditor",
}
COMPANIES = {
    "company", "organisation", "organization", "employer", "vendor", "supplier",
    "merchant",
}
# A column ending like this describes something, it does not hold it.
LABELS = {"id", "type", "status", "count", "flag", "indicator", "code"}


def words(name: str) -> list[str]:
    """"billingAddress_line1" -> ["billing", "address", "line", "1"]"""
    spaced = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", name)
    spaced = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1 \2", spaced)

    return re.findall(r"[a-z]+|[0-9]+", spaced.lower())


def guess_source(name: str) -> Optional[str]:
    """A Faker method, or a shape such as "digits:8", or None."""
    parts = words(name)

    if not parts:
        return None

    found, last = set(parts), parts[-1]
    joined = "".join(parts)

    if joined.endswith("countrycode"):
        return "country_code"
    if joined.endswith(("currency", "currencycode")):
        return "currency_code"
    if joined.endswith(("postcode", "postalcode", "zipcode", "zip")):
        return "postcode"
    if joined.endswith("sortcode"):
        return "digits:##-##-##"
    if joined.endswith(("accountnumber", "accountno")):
        return "digits:########"
    if found & {"uuid", "guid"}:
        return "uuid4"
    if last in LABELS:
        return None
    if "email" in found or joined.endswith("email"):
        return "email"
    if found & {"phone", "mobile", "telephone", "fax"} or joined.endswith("phone"):
        return "phone_number"
    if joined.endswith(("firstname", "forename", "givenname")):
        return "first_name"
    if joined.endswith(("lastname", "surname", "familyname")):
        return "last_name"
    if joined.endswith(("username", "userid")):
        return "user_name"
    if found & COMPANIES and (last in COMPANIES or last == "name"):
        return "company"
    if joined == "name" or (last == "name" and found & PEOPLE):
        return "name"
    if joined.endswith(("fullname", "customername", "contactname", "holdername")):
        return "name"
    if last in PEOPLE - {"account", "full", "contact"}:
        return "name"
    if "ip" in found:
        return "ipv4"
    if last in ("city", "town"):
        return "city"
    if last == "country" or joined == "countryname":
        return "country"
    if last == "street" or joined.endswith(("streetaddress", "addressline1", "address1")):
        return "street_address"
    if last == "address":
        return "address"
    if last == "iban":
        return "iban"
    if last in ("swift", "bic"):
        return "swift"
    if last in ("url", "website"):
        return "url"
    if last in ("job", "occupation") or joined.endswith("jobtitle"):
        return "job"
    if last in ("description", "notes", "note", "comment", "comments", "reason"):
        return "sentence"

    return None
