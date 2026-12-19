from django.urls import path

from .views import (
    CustomerDetailView,
    CustomerListCreateView,
    CustomerMeasurementListCreateView,
    MeasurementDetailView,
)

urlpatterns = [
    path("customers/", CustomerListCreateView.as_view(), name="customer-list"),
    path("customers/<uuid:pk>/", CustomerDetailView.as_view(), name="customer-detail"),
    path(
        "customers/<uuid:customer_id>/measurements/",
        CustomerMeasurementListCreateView.as_view(),
        name="customer-measurements",
    ),
    path("measurements/<uuid:pk>/", MeasurementDetailView.as_view(), name="measurement-detail"),
]
