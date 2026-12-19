from decimal import Decimal

from django.db.models import Sum
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import NotFound
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from orders.models import Order
from .models import Payment
from .serializers import PaymentSerializer


class PaymentListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PaymentSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ["payment_method", "payment_type", "order", "customer"]
    search_fields = ["order__order_number", "customer__full_name", "customer__phone", "reference_number", "notes"]
    ordering_fields = ["payment_date", "amount", "created_at"]
    ordering = ["-payment_date", "-created_at"]

    def get_queryset(self):
        qs = Payment.objects.filter(owner=self.request.user).select_related("order", "customer")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")
        if start_date:
            qs = qs.filter(payment_date__gte=start_date)
        if end_date:
            qs = qs.filter(payment_date__lte=end_date)
        return qs


class OrderPaymentsListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PaymentSerializer
    pagination_class = None

    def get_queryset(self):
        try:
            order = Order.objects.get(pk=self.kwargs["pk"], owner=self.request.user)
        except Order.DoesNotExist:
            raise NotFound("Order not found.")
        return Payment.objects.filter(owner=self.request.user, order=order).select_related("order", "customer")


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def payment_summary(request):
    owner = request.user
    payments_qs = Payment.objects.filter(owner=owner, status="Completed")
    total_recorded = payments_qs.aggregate(total=Sum("amount"))["total"] or Decimal("0.00")
    total_advance = (
        payments_qs.filter(payment_type="Advance").aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )

    active_orders = list(
        Order.objects.filter(owner=owner).exclude(status="Cancelled").prefetch_related("payments")
    )
    total_outstanding = Decimal("0.00")
    paid_orders = 0
    partially_paid_orders = 0
    unpaid_orders = 0

    for o in active_orders:
        paid = o.total_paid
        bal = max(o.total_amount - paid, Decimal("0.00"))
        total_outstanding += bal
        if paid <= Decimal("0.00"):
            unpaid_orders += 1
        elif paid < o.total_amount:
            partially_paid_orders += 1
        else:
            paid_orders += 1

    return Response(
        {
            "total_recorded": str(total_recorded),
            "total_advance": str(total_advance),
            "total_outstanding": str(total_outstanding),
            "paid_orders": paid_orders,
            "partially_paid_orders": partially_paid_orders,
            "unpaid_orders": unpaid_orders,
        }
    )
