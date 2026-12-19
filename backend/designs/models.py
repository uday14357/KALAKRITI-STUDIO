from django.db import models

from core.models import OwnerScopedModel

DESIGN_CATEGORY_CHOICES = [
    ("Blouse", "Blouse"),
    ("Kurti", "Kurti"),
    ("Lehenga", "Lehenga"),
    ("Saree", "Saree"),
    ("Dress", "Dress"),
    ("Other", "Other"),
]


class Design(OwnerScopedModel):
    name = models.CharField(max_length=160, db_index=True)
    category = models.CharField(max_length=30, choices=DESIGN_CATEGORY_CHOICES, default="Blouse", db_index=True)
    description = models.TextField(blank=True, default="")
    estimated_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_available = models.BooleanField(default=True, db_index=True)
    image_path = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["owner", "category"]),
            models.Index(fields=["owner", "is_available"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(estimated_price__gte=0),
                name="design_estimated_price_non_negative",
            )
        ]

    def __str__(self):
        return f"{self.name} ({self.category})"
