from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from core.storage import StorageServiceError, SupabaseStorageService, validate_image_upload
from customers.models import Customer, CustomerMeasurement
from designs.models import Design
from payments.models import Payment
from .models import Order, OrderItem, OrderStatusHistory, generate_order_number


def build_measurement_snapshot(measurement: CustomerMeasurement | None) -> dict:
    if not measurement:
        return {}
    fields = [
        "label",
        "garment_type",
        "unit",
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
    snapshot = {}
    for field in fields:
        val = getattr(measurement, field, None)
        if val is not None and val != "":
            snapshot[field] = str(val)
    if measurement.extra_measurements:
        snapshot["extra_measurements"] = measurement.extra_measurements
    if measurement.notes:
        snapshot["notes"] = measurement.notes
    return snapshot


class OrderItemSerializer(serializers.ModelSerializer):
    design_name = serializers.CharField(source="design.name", read_only=True, default=None)
    design_image_url = serializers.SerializerMethodField()
    measurement_label = serializers.CharField(source="measurement.label", read_only=True, default=None)

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "dress_type",
            "design",
            "design_name",
            "design_image_url",
            "measurement",
            "measurement_label",
            "measurement_snapshot",
            "fabric_details",
            "special_instructions",
            "quantity",
            "stitching_price",
            "material_cost",
            "additional_charges",
            "discount",
            "line_total",
        ]
        read_only_fields = ["id", "design_name", "design_image_url", "measurement_label", "line_total"]

    def get_design_image_url(self, obj):
        if obj.design and obj.design.image_path:
            return SupabaseStorageService.get_image_url(obj.design.image_path)
        return None

    def validate_quantity(self, value):
        if value < 1:
            raise serializers.ValidationError("Quantity must be at least 1.")
        return value

    def validate(self, attrs):
        for money_field in ("stitching_price", "material_cost", "additional_charges", "discount"):
            val = attrs.get(money_field, Decimal("0.00"))
            if val is not None and val < 0:
                raise serializers.ValidationError({money_field: "Amount cannot be negative."})

        request = self.context.get("request")
        if request:
            design = attrs.get("design")
            if design and design.owner_id != request.user.id:
                raise serializers.ValidationError({"design": "Selected design does not exist."})
            measurement = attrs.get("measurement")
            if measurement and measurement.owner_id != request.user.id:
                raise serializers.ValidationError({"measurement": "Selected measurement does not exist."})

        return attrs


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.CharField(source="changed_by.full_name", read_only=True, default=None)

    class Meta:
        model = OrderStatusHistory
        fields = ["id", "from_status", "to_status", "note", "changed_by_name", "created_at"]


class OrderCompactSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)
    customer_phone = serializers.CharField(source="customer.phone", read_only=True)
    dress_type = serializers.CharField(source="primary_dress_type", read_only=True)
    total_paid = serializers.SerializerMethodField()
    remaining_balance = serializers.SerializerMethodField()
    payment_status = serializers.CharField(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "customer_name",
            "customer_phone",
            "dress_type",
            "order_date",
            "delivery_date",
            "status",
            "total_amount",
            "total_paid",
            "remaining_balance",
            "payment_status",
            "created_at",
            "updated_at",
        ]

    def get_total_paid(self, obj):
        return str(obj.total_paid)

    def get_remaining_balance(self, obj):
        return str(obj.remaining_balance)


class OrderDetailSerializer(OrderCompactSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    payments = serializers.SerializerMethodField()
    customer_details = serializers.SerializerMethodField()
    reference_image_url = serializers.SerializerMethodField()

    class Meta(OrderCompactSerializer.Meta):
        fields = [
            *OrderCompactSerializer.Meta.fields,
            "fabric_details",
            "special_instructions",
            "notes",
            "reference_image_path",
            "reference_image_url",
            "customer_details",
            "items",
            "status_history",
            "payments",
        ]

    def get_payments(self, obj):
        from payments.serializers import PaymentSerializer

        qs = obj.payments.order_by("-payment_date", "-created_at")
        return PaymentSerializer(qs, many=True).data

    def get_customer_details(self, obj):
        return {
            "id": str(obj.customer_id),
            "full_name": obj.customer.full_name,
            "phone": obj.customer.phone,
            "email": obj.customer.email,
            "address": obj.customer.address,
            "preferences": obj.customer.preferences,
        }

    def get_reference_image_url(self, obj):
        return SupabaseStorageService.get_image_url(obj.reference_image_path)


class OrderWriteSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)
    advance_payment = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, default=Decimal("0.00"), write_only=True
    )
    advance_payment_method = serializers.ChoiceField(
        choices=[("Cash", "Cash"), ("UPI", "UPI"), ("Bank Transfer", "Bank Transfer"), ("Other", "Other")],
        required=False,
        default="Cash",
        write_only=True,
    )
    advance_reference_number = serializers.CharField(
        required=False, allow_blank=True, default="", write_only=True
    )
    reference_image = serializers.ImageField(write_only=True, required=False, allow_null=True)
    remove_reference_image = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "order_date",
            "delivery_date",
            "status",
            "fabric_details",
            "special_instructions",
            "notes",
            "items",
            "advance_payment",
            "advance_payment_method",
            "advance_reference_number",
            "reference_image",
            "remove_reference_image",
        ]
        read_only_fields = ["id", "order_number"]

    def validate_customer(self, customer):
        if customer.owner_id != self.context["request"].user.id:
            raise serializers.ValidationError("Selected customer does not exist.")
        return customer

    def validate_advance_payment(self, value):
        if value < 0:
            raise serializers.ValidationError("Advance payment cannot be negative.")
        return value

    def validate_reference_image(self, value):
        if value is not None:
            validate_image_upload(value)
        return value

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("Please add at least one garment item to this order.")
        return value

    def validate(self, attrs):
        order_date = attrs.get("order_date", getattr(self.instance, "order_date", timezone.localdate()))
        delivery_date = attrs.get("delivery_date", getattr(self.instance, "delivery_date", None))
        if delivery_date and order_date and delivery_date < order_date:
            raise serializers.ValidationError(
                {"delivery_date": "Delivery date cannot be earlier than the order date."}
            )
        return attrs

    def _compute_item_and_total(self, owner, order, items_data):
        total = Decimal("0.00")
        created_items = []
        for item_data in items_data:
            measurement = item_data.get("measurement")
            snapshot = item_data.get("measurement_snapshot") or build_measurement_snapshot(measurement)
            if measurement and not item_data.get("measurement_snapshot"):
                snapshot = build_measurement_snapshot(measurement)
            item = OrderItem(
                owner=owner,
                order=order,
                dress_type=item_data["dress_type"],
                design=item_data.get("design"),
                measurement=measurement,
                measurement_snapshot=snapshot,
                fabric_details=item_data.get("fabric_details", ""),
                special_instructions=item_data.get("special_instructions", ""),
                quantity=item_data.get("quantity", 1),
                stitching_price=item_data.get("stitching_price", Decimal("0.00")),
                material_cost=item_data.get("material_cost", Decimal("0.00")),
                additional_charges=item_data.get("additional_charges", Decimal("0.00")),
                discount=item_data.get("discount", Decimal("0.00")),
            )
            gross = Decimal(item.quantity) * (item.stitching_price + item.material_cost + item.additional_charges)
            if item.discount > gross:
                raise serializers.ValidationError(
                    {"items": "Discount cannot exceed the total price of a garment item."}
                )
            item.line_total = item.calculate_line_total()
            total += item.line_total
            created_items.append(item)
        return created_items, total.quantize(Decimal("0.01"))

    def create(self, validated_data):
        request = self.context["request"]
        owner = request.user
        items_data = validated_data.pop("items")
        advance_amount = validated_data.pop("advance_payment", Decimal("0.00"))
        advance_method = validated_data.pop("advance_payment_method", "Cash")
        advance_ref = validated_data.pop("advance_reference_number", "")
        ref_image = validated_data.pop("reference_image", None)
        validated_data.pop("remove_reference_image", None)

        ref_image_path = ""
        if ref_image:
            try:
                ref_image_path = SupabaseStorageService.upload_image(
                    uploaded_file=ref_image,
                    owner_id=str(owner.id),
                    folder="order-references",
                )
            except StorageServiceError as exc:
                raise serializers.ValidationError({"reference_image": str(exc)})

        with transaction.atomic():
            order_number = generate_order_number(owner)
            order = Order.objects.create(
                owner=owner,
                order_number=order_number,
                reference_image_path=ref_image_path,
                **validated_data,
            )
            items, total = self._compute_item_and_total(owner, order, items_data)
            if advance_amount > total:
                raise serializers.ValidationError(
                    {"advance_payment": f"Advance payment cannot exceed the order total ({total})."}
                )
            OrderItem.objects.bulk_create(items)
            order.total_amount = total
            order.save(update_fields=["total_amount", "updated_at"])

            OrderStatusHistory.objects.create(
                owner=owner,
                order=order,
                from_status="",
                to_status=order.status,
                note="Order created",
                changed_by=owner,
            )

            if advance_amount > Decimal("0.00"):
                Payment.objects.create(
                    owner=owner,
                    order=order,
                    customer=order.customer,
                    amount=advance_amount,
                    payment_date=order.order_date,
                    payment_method=advance_method,
                    payment_type="Advance" if advance_amount < total else "Final",
                    status="Completed",
                    reference_number=advance_ref,
                    notes="Advance payment recorded at order creation",
                )

        return order

    def update(self, instance, validated_data):
        request = self.context["request"]
        owner = request.user
        items_data = validated_data.pop("items", None)
        validated_data.pop("advance_payment", None)
        validated_data.pop("advance_payment_method", None)
        validated_data.pop("advance_reference_number", None)
        ref_image = validated_data.pop("reference_image", None)
        remove_ref_image = validated_data.pop("remove_reference_image", False)

        old_path = instance.reference_image_path
        old_status = instance.status

        if ref_image:
            try:
                instance.reference_image_path = SupabaseStorageService.upload_image(
                    uploaded_file=ref_image,
                    owner_id=str(owner.id),
                    folder="order-references",
                )
            except StorageServiceError as exc:
                raise serializers.ValidationError({"reference_image": str(exc)})
        elif remove_ref_image:
            instance.reference_image_path = ""

        with transaction.atomic():
            for attr, value in validated_data.items():
                setattr(instance, attr, value)

            if items_data is not None:
                new_items, total = self._compute_item_and_total(owner, instance, items_data)
                instance.items.all().delete()
                OrderItem.objects.bulk_create(new_items)
                instance.total_amount = total

            instance.save()

            if instance.status != old_status:
                OrderStatusHistory.objects.create(
                    owner=owner,
                    order=instance,
                    from_status=old_status,
                    to_status=instance.status,
                    note="Status updated via order edit",
                    changed_by=owner,
                )

        if old_path and old_path != instance.reference_image_path:
            SupabaseStorageService.delete_image(old_path)

        return instance


class OrderStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            ("Pending", "Pending"),
            ("Stitching", "Stitching"),
            ("Quality Check", "Quality Check"),
            ("Completed", "Completed"),
            ("Delivered", "Delivered"),
            ("Cancelled", "Cancelled"),
        ]
    )
    note = serializers.CharField(required=False, allow_blank=True, default="")
