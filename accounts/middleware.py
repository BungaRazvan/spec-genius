def set_active_tenant(request, user):
    request.tenant = None
    request.membership = None

    if not user or not user.is_authenticated:
        return

    requested_slug = request.headers.get("X-Tenant-Slug")
    memberships = user.memberships.select_related("tenant").order_by("joined_at")

    membership = None

    if requested_slug:
        membership = memberships.filter(tenant__slug=requested_slug).first()

    if membership is None:
        membership = memberships.first()

    if membership:
        request.membership = membership
        request.tenant = membership.tenant


class ActiveTenantMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        set_active_tenant(request, getattr(request, "user", None))
        return self.get_response(request)
