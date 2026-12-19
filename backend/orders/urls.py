from django.urls import path

from .views import (
    OrderDetailView,
    OrderListCreateView,
    OrderStatusUpdateView,
    dashboard_recent_orders,
    dashboard_summary,
    dashboard_upcoming_deliveries,
)

urlpatterns = [
    path("orders/", OrderListCreateView.as_view(), name="order-list"),
    path("orders/<uuid:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path("orders/<uuid:pk>/status/", OrderStatusUpdateView.as_view(), name="order-status-update"),
    path("dashboard/summary/", dashboard_summary, name="dashboard-summary"),
    path("dashboard/recent-orders/", dashboard_recent_orders, name="dashboard-recent-orders"),
    path("dashboard/upcoming-deliveries/", dashboard_upcoming_deliveries, name="dashboard-upcoming-deliveries"),
]
