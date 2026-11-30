class ActiveTenantMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.tenant = None
        request.membership = None

        user = getattr(request, "user", None)
        if user and user.is_authenticated:
            requested_slug = request.headers.get("X-Tenant-Slug")
            memberships = user.memberships.select_related("tenant").order_by(
                "joined_at"
            )

            membership = None
            if requested_slug:
                membership = memberships.filter(tenant__slug=requested_slug).first()
            if membership is None:
                membership = memberships.first()

            if membership:
                request.membership = membership
                request.tenant = membership.tenant

        return self.get_response(request)
