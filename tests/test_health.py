from django.test import TestCase


class HealthTests(TestCase):
    def test_answers_any_host_without_waking_the_database(self):
        with self.assertNumQueries(0):
            response = self.client.get("/healthz", HTTP_HOST="10.0.0.1")

        self.assertEqual(response.status_code, 200)
