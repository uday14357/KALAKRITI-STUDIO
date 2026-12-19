from decimal import Decimal
from django.db import transaction
from rest_framework import serializers

from orders.models import Order
from .models import InventoryItem, InventoryTransaction


class InventoryTransactionSerializer(serializers.ModelSerializer):
    reference_order_number = serializers.CharField(source="reference_order.order_number", read_only=True, default=None)

    class Meta:
        model = InventoryTransaction
        fields = [
            "id",
            "item",
            "transaction_type",
            "quantity_change",
            "balance_after",
            "reference_order",
            "reference_order_number",
            "notes",
            "transaction_date",
            "created_at",
        ]
        read_only_fields = ["id", "item", "balance_after", "reference_order_number", "transaction_date", "created_at"]

    def validate_quantity_change(self, value):
        if value <= 0:
            raise serializers.ValidationError("Quantity change must be greater than zero.")
        return value

    def validate_reference_order(self, order):
        if order is not None and order.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Selected order does not exist.")
        return order


class InventoryItemSerializer(serializers.ModelSerializer):
    stock_status = serializers.CharField(read_only=True)
    is_low_stock = serializers.SerializerMethodField()

    class Meta:
        model = InventoryItem
        fields = [
            "id",
            "fabric_name",
            "fabric_category",
            "colour",
            "quantity",
            "unit",
            "purchase_price",
            "supplier_name",
            "minimum_stock_threshold",
            "notes",
            "stock_status",
            "is_low_stock",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "stock_status", "is_low_stock", "created_at", "updated_at"]

    def get_is_low_stock(self, obj):
        return obj.quantity <= obj.minimum_stock_threshold

    def validate_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError("Stock quantity cannot be negative.")
        return value

    def validate_purchase_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Purchase price cannot be negative.")
        return value

    def validate_minimum_stock_threshold(self, value):
        if value < 0:
            raise serializers.ValidationError("Minimum stock threshold cannot be negative.")
        return value

    def create(self, validated_data):
        owner = self.context["request"].user
        with transaction.atomic():
            item = InventoryItem.objects.create(owner=owner, **validated_data)
            if item.quantity > Decimal("0"):
                InventoryTransaction.objects.create(
                    owner=owner,
                    item=item,
                    transaction_type="ADD",
                    quantity_change=item.quantity,
                    balance_after=item.quantity,
                    notes="Initial opening stock",
                )
        return item

    def update(self, instance, validated_data):
        owner = self.context["request"].user
        new_qty = validated_data.get("quantity", instance.quantity)
        with transaction.atomic():
            locked = InventoryItem.objects.select_for_update().get(pk=instance.pk)
            diff = new_qty - locked.quantity
            for attr, value in validated_data.items():
                setattr(locked, attr, value)
            locked.save()
            if diff != Decimal("0"):
                InventoryTransaction.objects.create(
                    owner=owner,
                    item=locked,
                    transaction_type="ADJUST_IN" if diff > 0 else "ADJUST_OUT",
                    quantity_change=abs(diff),
                    balance_after=locked.quantity,
                    notes="Updated via item edit",
                )
        return locked
