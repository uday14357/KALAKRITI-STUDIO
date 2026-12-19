from django.db import models, transaction
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.permissions import IsOwner
from .models import InventoryItem, InventoryTransaction
from .serializers import InventoryItemSerializer, InventoryTransactionSerializer


class InventoryListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = InventoryItemSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ["fabric_category", "unit"]
    search_fields = ["fabric_name", "colour", "supplier_name", "fabric_category"]
    ordering_fields = ["fabric_name", "quantity", "purchase_price", "created_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        qs = InventoryItem.objects.filter(owner=self.request.user)
        stock_filter = self.request.query_params.get("stock_status")
        if stock_filter == "low":
            qs = qs.filter(quantity__gt=0, quantity__lte=models.F("minimum_stock_threshold"))
        elif stock_filter == "out":
            qs = qs.filter(quantity=0)
        elif stock_filter == "low_or_out":
            qs = qs.filter(quantity__lte=models.F("minimum_stock_threshold"))
        elif stock_filter == "in_stock":
            qs = qs.filter(quantity__gt=models.F("minimum_stock_threshold"))
        return qs


class InventoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsOwner]
    serializer_class = InventoryItemSerializer

    def get_queryset(self):
        return InventoryItem.objects.filter(owner=self.request.user)


class InventoryTransactionListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = InventoryTransactionSerializer
    pagination_class = None

    def get_item(self):
        try:
            return InventoryItem.objects.get(pk=self.kwargs["pk"], owner=self.request.user)
        except InventoryItem.DoesNotExist:
            raise NotFound("Inventory item not found.")

    def get_queryset(self):
        item = self.get_item()
        return InventoryTransaction.objects.filter(owner=self.request.user, item=item).select_related("reference_order")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        txn_type = serializer.validated_data["transaction_type"]
        qty_change = serializer.validated_data["quantity_change"]
        reference_order = serializer.validated_data.get("reference_order")
        notes = serializer.validated_data.get("notes", "")

        with transaction.atomic():
            try:
                item = InventoryItem.objects.select_for_update().get(pk=self.kwargs["pk"], owner=request.user)
            except InventoryItem.DoesNotExist:
                raise NotFound("Inventory item not found.")

            if txn_type in ("ADD", "ADJUST_IN"):
                new_balance = item.quantity + qty_change
            else:
                new_balance = item.quantity - qty_change
                if new_balance < 0:
                    raise ValidationError(
                        {
                            "quantity_change": (
                                f"Insufficient stock. Available quantity is {item.quantity} {item.unit}."
                            )
                        }
                    )

            item.quantity = new_balance
            item.save(update_fields=["quantity", "updated_at"])

            txn = InventoryTransaction.objects.create(
                owner=request.user,
                item=item,
                transaction_type=txn_type,
                quantity_change=qty_change,
                balance_after=new_balance,
                reference_order=reference_order,
                notes=notes,
            )

        return Response(
            {
                "transaction": InventoryTransactionSerializer(txn).data,
                "item": InventoryItemSerializer(item).data,
            },
            status=status.HTTP_201_CREATED,
        )
