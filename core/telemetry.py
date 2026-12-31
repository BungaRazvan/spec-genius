"""Error reporting. Only IDs and code locations may leave the server, never content.

Contracts and the files tested against them can hold personal and health data,
so anything that could carry it is switched off.
"""

import sentry_sdk

DATA_COLLECTION = {
    "user_info": False,
    "cookies": {"mode": "off"},
    "http_headers": {"request": {"mode": "off"}},
    "http_bodies": [],
    "url_query_params": {"mode": "off"},
    "database_query_data": False,
    "queues": False,
    "graphql": {"document": False, "variables": False},
    "gen_ai": {"inputs": False, "outputs": False},
    "mcp": {"inputs": False, "outputs": False},
    # Locals hold rows of the files being tested.
    "stack_frame_variables": False,
}


def scrub_event(event, hint):
    """A second line of defence, should an SDK default change."""
    request = event.get("request")

    if request:
        event["request"] = {
            "method": request.get("method"),
            "url": str(request.get("url", "")).split("?")[0],
        }

    event.pop("user", None)

    breadcrumbs = event.get("breadcrumbs") or {}

    for crumb in breadcrumbs.get("values", []):
        data = crumb.get("data") or {}
        data.pop("http.query", None)
        data.pop("http.fragment", None)

    return event


def init_sentry(dsn: str, environment: str, **options) -> None:
    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        data_collection=DATA_COLLECTION,
        max_request_body_size="never",
        before_send=scrub_event,
        **options,
    )
