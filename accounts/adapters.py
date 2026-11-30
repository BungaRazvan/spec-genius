from allauth.account.adapter import DefaultAccountAdapter

from django.db import transaction
from django.core.exceptions import ValidationError

from accounts.models import Tenant, TenantMembership


class SpecGeniusAccountAdapter(DefaultAccountAdapter):
    def is_open_for_signup(self, request):
        return True

    def user_can_authenticate(self, user):
        if getattr(user, "is_defunct", False) or not getattr(user, "can_login", True):
            return False

        return super().user_can_authenticate(user)

    def authenticate(self, request, **credentials):
        user = super().authenticate(request, **credentials)

        if user and (
            getattr(user, "is_defunct", False) or not getattr(user, "can_login", True)
        ):
            raise ValidationError("This account cannot log in.")

        return user

    @transaction.atomic
    def save_user(self, request, user, form, commit=True):
        user = super().save_user(request, user, form, commit)

        if commit:
            user.save()
            display_name = user.get_full_name().strip() or user.email.split("@")[0]
            tenant = Tenant.objects.create(
                name=f"{display_name}'s Workspace",
                account_type=Tenant.AccountType.PERSONAL,
                auth_policy=Tenant.AuthPolicy.STANDARD,
            )

            TenantMembership.objects.create(
                tenant=tenant, user=user, role=TenantMembership.Role.OWNER
            )

        return user
