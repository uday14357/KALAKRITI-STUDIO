import json
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import F, Q, Sum
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsOwner
from core.storage import SupabaseStorageService
from customers.models import Customer
from inventory.models import InventoryItem
from payments.models import Payment
from .models import Order, OrderStatusHistory
from .serializers import (
    OrderCompactSerializer,
    OrderDetailSerializer,
    OrderStatusUpdateSerializer,
    OrderWriteSerializer,
)


def parse_multipart_order_data(request):
    """Allow multipart uploads to pass `items` as a JSON string alongside a reference_image file."""
    data = request.data.copy() if hasattr(request.data, "copy") else dict(request.data)
    raw_items = data.get("items")
    if isinstance(raw_items, str):
        try:
            data["items"] = json.loads(raw_items)
        except json.JSONDecodeError:
            pass
    return data


class OrderListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ["status", "customer"]
    search_fields = ["order_number", "customer__full_name", "customer__phone", "items__dress_type"]
    ordering_fields = ["order_date", "delivery_date", "total_amount", "created_at"]
    ordering = ["-order_date", "-created_at"]

    def get_queryset(self):
        qs = (
            Order.objects.filter(owner=self.request.user)
            .select_related("customer")
            .prefetch_related("items", "payments")
            .distinct()
        )
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")
        if start_date:
            qs = qs.filter(order_date__gte=start_date)
        if end_date:
            qs = qs.filter(order_date__lte=end_date)
        return qs

    def get_serializer_class(self):
        if self.request.method == "POST":
            return OrderWriteSerializer
        return OrderCompactSerializer

    def create(self, request, *args, **kwargs):
        payload = parse_multipart_order_data(request)
        serializer = OrderWriteSerializer(data=payload, context={"request": request})
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        refreshed = (
            Order.objects.select_related("customer")
            .prefetch_related("items__design", "items__measurement", "payments", "status_history__changed_by")
            .get(pk=order.pk)
        )
        return Response(OrderDetailSerializer(refreshed).data, status=status.HTTP_201_CREATED)


class OrderDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsOwner]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        return (
            Order.objects.filter(owner=self.request.user)
            .select_related("customer")
            .prefetch_related("items__design", "items__measurement", "payments", "status_history__changed_by")
        )

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return OrderWriteSerializer
        return OrderDetailSerializer

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        payload = parse_multipart_order_data(request)
        serializer = OrderWriteSerializer(
            instance, data=payload, partial=partial, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        refreshed = self.get_queryset().get(pk=order.pk)
        return Response(OrderDetailSerializer(refreshed).data, status=status.HTTP_200_OK)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.payments.exists():
            return Response(
                {
                    "error": "Orders with recorded payments cannot be deleted to preserve financial history. "
                    "Please cancel the order instead."
                },
                status=status.HTTP_409_CONFLICT,
            )
        old_path = instance.reference_image_path
        instance.delete()
        if old_path:
            SupabaseStorageService.delete_image(old_path)
        return Response(status=status.HTTP_204_NO_CONTENT)


class OrderStatusUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        try:
            order = Order.objects.get(pk=pk, owner=request.user)
        except Order.DoesNotExist:
            return Response({"error": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = OrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]
        note = serializer.validated_data.get("note", "")

        if order.status != new_status or note:
            with transaction.atomic():
                old_status = order.status
                order.status = new_status
                order.save(update_fields=["status", "updated_at"])
                OrderStatusHistory.objects.create(
                    owner=request.user,
                    order=order,
                    from_status=old_status,
                    to_status=new_status,
                    note=note or f"Status updated from {old_status} to {new_status}",
                    changed_by=request.user,
                )

        refreshed = (
            Order.objects.select_related("customer")
            .prefetch_related("items__design", "items__measurement", "payments", "status_history__changed_by")
            .get(pk=order.pk)
        )
        return Response(OrderDetailSerializer(refreshed).data, status=status.HTTP_200_OK)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard_summary(request):
    owner = request.user
    today = timezone.localdate()
    start_date = request.query_params.get("start_date")
    end_date = request.query_params.get("end_date")

    orders_qs = Order.objects.filter(owner=owner)
    payments_qs = Payment.objects.filter(owner=owner, status="Completed")

    if start_date:
        orders_qs = orders_qs.filter(order_date__gte=start_date)
        payments_qs = payments_qs.filter(payment_date__gte=start_date)
    if end_date:
        orders_qs = orders_qs.filter(order_date__lte=end_date)
        payments_qs = payments_qs.filter(payment_date__lte=end_date)

    total_orders = orders_qs.count()
    pending_orders = orders_qs.exclude(status__in=["Delivered", "Cancelled"]).count()
    delivered_orders = orders_qs.filter(status="Delivered").count()
    cancelled_orders = orders_qs.filter(status="Cancelled").count()

    # Today's sales = actual payments received today
    todays_sales = (
        Payment.objects.filter(owner=owner, status="Completed", payment_date=today)
        .aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )

    period_collected = payments_qs.aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

    active_non_cancelled = orders_qs.exclude(status="Cancelled")
    total_order_value = active_non_cancelled.aggregate(total=Sum("total_amount"))["total"] or Decimal("0.00")
    total_paid_on_active = (
        Payment.objects.filter(owner=owner, status="Completed", order__in=active_non_cancelled)
        .aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )
    outstanding_balance = max(total_order_value - total_paid_on_active, Decimal("0.00"))

    total_customers = Customer.objects.filter(owner=owner).count()

    # Orders requiring attention: overdue or due within 2 days and not delivered/cancelled
    soon = today + timedelta(days=2)
    attention_qs = (
        Order.objects.filter(owner=owner, delivery_date__lte=soon)
        .exclude(status__in=["Delivered", "Cancelled"])
        .select_related("customer")
        .prefetch_related("items", "payments")
        .order_by("delivery_date")[:6]
    )

    low_stock_count = InventoryItem.objects.filter(
        owner=owner, quantity__lte=F("minimum_stock_threshold")
    ).count()

    recent_customers = list(
        Customer.objects.filter(owner=owner)
        .order_by("-created_at")
        .values("id", "full_name", "phone", "created_at")[:5]
    )
    for c in recent_customers:
        c["id"] = str(c["id"])

    return Response(
        {
            "total_orders": total_orders,
            "pending_orders": pending_orders,
            "delivered_orders": delivered_orders,
            "cancelled_orders": cancelled_orders,
            "todays_sales": str(todays_sales),
            "period_collected": str(period_collected),
            "outstanding_balance": str(outstanding_balance),
            "total_customers": total_customers,
            "low_stock_count": low_stock_count,
            "orders_requiring_attention": OrderCompactSerializer(attention_qs, many=True).data,
            "recent_customers": recent_customers,
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard_recent_orders(request):
    start_date = request.query_params.get("start_date")
    end_date = request.query_params.get("end_date")
    qs = (
        Order.objects.filter(owner=request.user)
        .select_related("customer")
        .prefetch_related("items", "payments")
        .order_by("-order_date", "-created_at")
    )
    if start_date:
        qs = qs.filter(order_date__gte=start_date)
    if end_date:
        qs = qs.filter(order_date__lte=end_date)
    return Response(OrderCompactSerializer(qs[:8], many=True).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard_upcoming_deliveries(request):
    today = timezone.localdate()
    days = int(request.query_params.get("days", "14"))
    horizon = today + timedelta(days=min(max(days, 1), 90))
    qs = (
        Order.objects.filter(owner=request.user, delivery_date__lte=horizon)
        .exclude(status__in=["Delivered", "Cancelled"])
        .select_related("customer")
        .prefetch_related("items", "payments")
        .order_by("delivery_date")
    )
    return Response(OrderCompactSerializer(qs[:10], many=True).data)
