from django.core.management.base import BaseCommand

from contracts.services.file_validation.jobs import clean_up


class Command(BaseCommand):
    help = "Fail abandoned file tests and delete their uploads."

    def handle(self, *args, **options):
        clean_up()
