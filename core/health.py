from django.http import HttpResponse


class HealthCheckMiddleware:
    """Answers before host checks, which a probe by IP address would fail.

    Does not query the database: regular probes would stop it from pausing.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path != "/healthz":
            return self.get_response(request)

        return HttpResponse("ok", content_type="text/plain")
