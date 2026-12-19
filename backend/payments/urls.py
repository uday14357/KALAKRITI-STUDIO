from django.urls import path

from .views import OrderPaymentsListView, PaymentListCreateView, payment_summary

urlpatterns = [
    path("payments/", PaymentListCreateView.as_view(), name="payment-list"),
    path("payments/summary/", payment_summary, name="payment-summary"),
    path("orders/<uuid:pk>/payments/", OrderPaymentsListView.as_view(), name="order-payments"),
]
