import re
from django.db import models

from core.models import OwnerScopedModel

GARMENT_TYPE_CHOICES = [
    ("Blouse", "Blouse"),
    ("Kurti", "Kurti"),
    ("Lehenga", "Lehenga"),
    ("Saree", "Saree"),
    ("Dress", "Dress"),
    ("Other", "Other"),
]

MEASUREMENT_UNIT_CHOICES = [
    ("in", "Inches"),
    ("cm", "Centimeters"),
]


def normalize_phone(value: str) -> str:
    return re.sub(r"[^\d+]", "", (value or "").strip())


class Customer(OwnerScopedModel):
    full_name = models.CharField(max_length=150, db_index=True)
    phone = models.CharField(max_length=20, db_index=True)
    email = models.EmailField(blank=True, default="")
    address = models.TextField(blank=True, default="")
    preferences = models.TextField(blank=True, default="")
    notes = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["owner", "phone"],
                name="unique_customer_phone_per_owner",
            )
        ]
        indexes = [
            models.Index(fields=["owner", "full_name"]),
            models.Index(fields=["owner", "phone"]),
        ]

    def save(self, *args, **kwargs):
        self.phone = normalize_phone(self.phone)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.full_name} ({self.phone})"


class CustomerMeasurement(OwnerScopedModel):
    customer = models.ForeignKey(
        Customer,
        on_delete=models.CASCADE,
        related_name="measurements",
        db_index=True,
    )
    label = models.CharField(max_length=120, default="Standard Fit")
    garment_type = models.CharField(max_length=30, choices=GARMENT_TYPE_CHOICES, default="Blouse")
    unit = models.CharField(max_length=5, choices=MEASUREMENT_UNIT_CHOICES, default="in")

    # Common boutique body measurement fields (nullable numeric decimals)
    bust = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    waist = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    hip = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    shoulder = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    sleeve_length = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    armhole = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    neck_front = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    neck_back = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    garment_length = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    bottom_length = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    thigh = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    ankle = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)

    # Extra custom measurements (e.g., {"Katori": "6.5", "Dart Point": "9.5"})
    extra_measurements = models.JSONField(default=dict, blank=True)
    notes = models.TextField(blank=True, default="")
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_default", "-updated_at"]
        indexes = [
            models.Index(fields=["owner", "customer", "garment_type"]),
        ]

    def __str__(self):
        return f"{self.customer.full_name} — {self.garment_type} ({self.label})"
