from decimal import Decimal
from django.conf import settings
from django.db import models
from django.utils import timezone

from core.models import OwnerScopedModel

ORDER_STATUS_CHOICES = [
    ("Pending", "Pending"),
    ("Stitching", "Stitching"),
    ("Quality Check", "Quality Check"),
    ("Completed", "Completed"),
    ("Delivered", "Delivered"),
    ("Cancelled", "Cancelled"),
]

DRESS_TYPE_CHOICES = [
    ("Blouse", "Blouse"),
    ("Kurti", "Kurti"),
    ("Lehenga", "Lehenga"),
    ("Saree", "Saree"),
    ("Dress", "Dress"),
    ("Other", "Other"),
]


class OrderSequence(models.Model):
    """Per-owner, per-year atomic counter for unique human-readable Order IDs."""

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="order_sequences")
    year = models.PositiveIntegerField()
    last_number = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["owner", "year"], name="unique_order_seq_owner_year"),
        ]


def generate_order_number(owner) -> str:
    year = timezone.localdate().year
    seq, _ = OrderSequence.objects.select_for_update().get_or_create(
        owner=owner,
        year=year,
        defaults={"last_number": 0},
    )
    seq.last_number += 1
    seq.save(update_fields=["last_number"])
    return f"KS-{year}-{seq.last_number:04d}"


class Order(OwnerScopedModel):
    order_number = models.CharField(max_length=30, db_index=True)
    customer = models.ForeignKey(
        "customers.Customer",
        on_delete=models.PROTECT,
        related_name="orders",
        db_index=True,
    )
    order_date = models.DateField(default=timezone.localdate, db_index=True)
    delivery_date = models.DateField(db_index=True)
    status = models.CharField(max_length=30, choices=ORDER_STATUS_CHOICES, default="Pending", db_index=True)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    fabric_details = models.TextField(blank=True, default="")
    special_instructions = models.TextField(blank=True, default="")
    notes = models.TextField(blank=True, default="")
    reference_image_path = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-order_date", "-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["owner", "order_number"], name="unique_order_number_per_owner"),
            models.CheckConstraint(condition=models.Q(total_amount__gte=0), name="order_total_non_negative"),
        ]
        indexes = [
            models.Index(fields=["owner", "status"]),
            models.Index(fields=["owner", "delivery_date"]),
            models.Index(fields=["owner", "order_date"]),
            models.Index(fields=["owner", "customer"]),
        ]

    @property
    def total_paid(self) -> Decimal:
        # Use prefetched payments if available to avoid N+1 queries
        if hasattr(self, "_prefetched_objects_cache") and "payments" in self._prefetched_objects_cache:
            return sum(
                (p.amount for p in self.payments.all() if p.status == "Completed"),
                Decimal("0.00"),
            )
        from django.db.models import Sum

        return (
            self.payments.filter(status="Completed").aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )

    @property
    def remaining_balance(self) -> Decimal:
        return self.total_amount - self.total_paid

    @property
    def payment_status(self) -> str:
        paid = self.total_paid
        if paid <= Decimal("0.00"):
            return "Unpaid"
        if paid < self.total_amount:
            return "Partially Paid"
        return "Paid"

    @property
    def primary_dress_type(self) -> str:
        items = list(self.items.all()) if hasattr(self, "_prefetched_objects_cache") and "items" in self._prefetched_objects_cache else list(self.items.all())
        if not items:
            return "Custom"
        if len(items) == 1:
            return items[0].dress_type
        return f"{items[0].dress_type} +{len(items) - 1}"

    def __str__(self):
        return f"{self.order_number} — {self.customer.full_name}"


class OrderItem(OwnerScopedModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items", db_index=True)
    dress_type = models.CharField(max_length=40, choices=DRESS_TYPE_CHOICES, default="Blouse")
    design = models.ForeignKey(
        "designs.Design",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
    )
    measurement = models.ForeignKey(
        "customers.CustomerMeasurement",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
    )
    measurement_snapshot = models.JSONField(default=dict, blank=True)
    fabric_details = models.TextField(blank=True, default="")
    special_instructions = models.TextField(blank=True, default="")
    quantity = models.PositiveIntegerField(default=1)
    stitching_price = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    material_cost = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    additional_charges = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    line_total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(condition=models.Q(quantity__gte=1), name="order_item_qty_positive"),
            models.CheckConstraint(condition=models.Q(line_total__gte=0), name="order_item_line_total_non_negative"),
        ]

    def calculate_line_total(self) -> Decimal:
        gross = Decimal(self.quantity) * (self.stitching_price + self.material_cost + self.additional_charges)
        net = gross - self.discount
        if net < Decimal("0.00"):
            net = Decimal("0.00")
        return net.quantize(Decimal("0.01"))

    def __str__(self):
        return f"{self.order.order_number}: {self.dress_type} x{self.quantity}"


class OrderStatusHistory(OwnerScopedModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_history", db_index=True)
    from_status = models.CharField(max_length=30, blank=True, default="")
    to_status = models.CharField(max_length=30, choices=ORDER_STATUS_CHOICES)
    note = models.TextField(blank=True, default="")
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_status_changes",
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.order.order_number}: {self.from_status or 'NEW'} -> {self.to_status}"
