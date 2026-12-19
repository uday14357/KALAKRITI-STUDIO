from django.db import models
from django.utils import timezone

from core.models import OwnerScopedModel

PAYMENT_METHOD_CHOICES = [
    ("Cash", "Cash"),
    ("UPI", "UPI"),
    ("Bank Transfer", "Bank Transfer"),
    ("Other", "Other"),
]

PAYMENT_STATUS_CHOICES = [
    ("Completed", "Completed"),
]

PAYMENT_TYPE_CHOICES = [
    ("Advance", "Advance"),
    ("Installment", "Installment"),
    ("Final", "Final Settlement"),
    ("Other", "Other"),
]


class Payment(OwnerScopedModel):
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="payments",
        db_index=True,
    )
    customer = models.ForeignKey(
        "customers.Customer",
        on_delete=models.PROTECT,
        related_name="payments",
        db_index=True,
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_date = models.DateField(default=timezone.localdate, db_index=True)
    payment_method = models.CharField(max_length=30, choices=PAYMENT_METHOD_CHOICES, default="Cash", db_index=True)
    payment_type = models.CharField(max_length=20, choices=PAYMENT_TYPE_CHOICES, default="Advance")
    status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default="Completed")
    reference_number = models.CharField(max_length=120, blank=True, default="")
    notes = models.TextField(blank=True, default="")
    is_overpayment = models.BooleanField(default=False)
    overpayment_reason = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-payment_date", "-created_at"]
        indexes = [
            models.Index(fields=["owner", "payment_date"]),
            models.Index(fields=["owner", "order"]),
            models.Index(fields=["owner", "customer"]),
        ]
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="payment_amount_positive"),
        ]

    def __str__(self):
        return f"{self.order.order_number} — {self.amount} ({self.payment_method})"
