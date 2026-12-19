from decimal import Decimal
from django.db.models import Sum
from rest_framework import serializers

from .models import Customer, CustomerMeasurement, normalize_phone

NUMERIC_MEASUREMENT_FIELDS = [
    "bust",
    "waist",
    "hip",
    "shoulder",
    "sleeve_length",
    "armhole",
    "neck_front",
    "neck_back",
    "garment_length",
    "bottom_length",
    "thigh",
    "ankle",
]


class CustomerMeasurementSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerMeasurement
        fields = [
            "id",
            "customer",
            "label",
            "garment_type",
            "unit",
            *NUMERIC_MEASUREMENT_FIELDS,
            "extra_measurements",
            "notes",
            "is_default",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "customer", "created_at", "updated_at"]

    def validate(self, attrs):
        for field in NUMERIC_MEASUREMENT_FIELDS:
            val = attrs.get(field)
            if val is not None and val < 0:
                raise serializers.ValidationError({field: "Measurement cannot be negative."})
        return attrs


class CustomerListSerializer(serializers.ModelSerializer):
    total_orders = serializers.IntegerField(read_only=True, default=0)
    last_order_date = serializers.DateField(read_only=True, default=None)

    class Meta:
        model = Customer
        fields = [
            "id",
            "full_name",
            "phone",
            "email",
            "address",
            "preferences",
            "notes",
            "total_orders",
            "last_order_date",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "total_orders", "last_order_date", "created_at", "updated_at"]

    def validate_phone(self, value):
        normalized = normalize_phone(value)
        if len(re_digits(normalized)) < 7:
            raise serializers.ValidationError("Please enter a valid phone number.")
        owner = self.context["request"].user
        qs = Customer.objects.filter(owner=owner, phone=normalized)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A customer with this phone number already exists.")
        return normalized


def re_digits(value: str) -> str:
    return "".join(ch for ch in value if ch.isdigit())


class CustomerDetailSerializer(CustomerListSerializer):
    measurements = CustomerMeasurementSerializer(many=True, read_only=True)
    orders_summary = serializers.SerializerMethodField()
    recent_orders = serializers.SerializerMethodField()

    class Meta(CustomerListSerializer.Meta):
        fields = [
            *CustomerListSerializer.Meta.fields,
            "measurements",
            "orders_summary",
            "recent_orders",
        ]

    def get_orders_summary(self, obj):
        from payments.models import Payment

        orders = obj.orders.exclude(status="Cancelled")
        total_billed = orders.aggregate(total=Sum("total_amount"))["total"] or Decimal("0.00")
        total_paid = (
            Payment.objects.filter(owner=obj.owner, customer=obj, status="Completed")
            .aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        balance = max(total_billed - total_paid, Decimal("0.00"))
        return {
            "total_orders": obj.orders.count(),
            "active_orders": obj.orders.exclude(status__in=["Delivered", "Cancelled"]).count(),
            "total_billed": str(total_billed),
            "total_paid": str(total_paid),
            "outstanding_balance": str(balance),
        }

    def get_recent_orders(self, obj):
        from orders.serializers import OrderCompactSerializer

        orders = obj.orders.prefetch_related("items", "payments").order_by("-order_date", "-created_at")[:25]
        return OrderCompactSerializer(orders, many=True).data
