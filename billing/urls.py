from django.urls import path

from billing import views

urlpatterns = [
    path("", views.BillingView.as_view(), name="billing"),
    path("checkout/", views.CheckoutView.as_view(), name="billing-checkout"),
    path("portal/", views.PortalView.as_view(), name="billing-portal"),
    path("webhook/", views.stripe_webhook, name="billing-webhook"),
]
