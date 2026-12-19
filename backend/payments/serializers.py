from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from orders.models import Order
from .models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)
    customer_phone = serializers.CharField(source="customer.phone", read_only=True)
    allow_overpayment = serializers.BooleanField(write_only=True, required=False, default=False)
    allow_duplicate = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = Payment
        fields = [
            "id",
            "order",
            "order_number",
            "customer",
            "customer_name",
            "customer_phone",
            "amount",
            "payment_date",
            "payment_method",
            "payment_type",
            "status",
            "reference_number",
            "notes",
            "is_overpayment",
            "overpayment_reason",
            "allow_overpayment",
            "allow_duplicate",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "order_number",
            "customer",
            "customer_name",
            "customer_phone",
            "status",
            "is_overpayment",
            "created_at",
            "updated_at",
        ]

    def validate_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Payment amount must be greater than zero.")
        return value

    def validate_order(self, order):
        if order.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Selected order does not exist.")
        return order

    def validate(self, attrs):
        order: Order = attrs["order"]
        amount: Decimal = attrs["amount"]
        allow_overpayment = attrs.get("allow_overpayment", False)
        overpayment_reason = (attrs.get("overpayment_reason") or "").strip()
        allow_duplicate = attrs.get("allow_duplicate", False)
        payment_date = attrs.get("payment_date", timezone.localdate())
        payment_method = attrs.get("payment_method", "Cash")
        reference_number = (attrs.get("reference_number") or "").strip()

        # Prevent accidental duplicate submission within 60 seconds
        if not allow_duplicate:
            cutoff = timezone.now() - timedelta(seconds=60)
            dup = Payment.objects.filter(
                owner=order.owner,
                order=order,
                amount=amount,
                payment_date=payment_date,
                payment_method=payment_method,
                reference_number=reference_number,
                created_at__gte=cutoff,
            ).exists()
            if dup:
                raise serializers.ValidationError(
                    {
                        "non_field_errors": [
                            "A matching payment was just recorded for this order. "
                            "Please confirm if this is a separate payment."
                        ],
                        "code": "duplicate_warning",
                    }
                )

        remaining = order.remaining_balance
        if amount > remaining:
            if not allow_overpayment or not overpayment_reason:
                raise serializers.ValidationError(
                    {
                        "amount": (
                            f"Payment exceeds remaining balance ({remaining:.2f}). "
                            "To record an overpayment, confirm and provide a documented reason."
                        ),
                        "code": "overpayment_warning",
                        "remaining_balance": str(remaining),
                    }
                )
            attrs["is_overpayment"] = True
        else:
            attrs["is_overpayment"] = False
            attrs["overpayment_reason"] = ""

        return attrs

    def create(self, validated_data):
        validated_data.pop("allow_overpayment", None)
        validated_data.pop("allow_duplicate", None)
        order = validated_data["order"]
        owner = self.context["request"].user
        with transaction.atomic():
            locked_order = Order.objects.select_for_update().get(pk=order.pk)
            payment = Payment.objects.create(
                owner=owner,
                customer=locked_order.customer,
                status="Completed",
                **validated_data,
            )
        return payment
