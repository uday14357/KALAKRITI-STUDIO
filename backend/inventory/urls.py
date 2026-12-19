from django.urls import path

from .views import (
    InventoryDetailView,
    InventoryListCreateView,
    InventoryTransactionListCreateView,
)

urlpatterns = [
    path("inventory/", InventoryListCreateView.as_view(), name="inventory-list"),
    path("inventory/<uuid:pk>/", InventoryDetailView.as_view(), name="inventory-detail"),
    path(
        "inventory/<uuid:pk>/transactions/",
        InventoryTransactionListCreateView.as_view(),
        name="inventory-transactions",
    ),
]
