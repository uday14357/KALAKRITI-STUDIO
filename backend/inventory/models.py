from django.db import models

from core.models import OwnerScopedModel

FABRIC_CATEGORY_CHOICES = [
    ("Silk", "Silk"),
    ("Cotton", "Cotton"),
    ("Georgette", "Georgette"),
    ("Chiffon", "Chiffon"),
    ("Organza", "Organza"),
    ("Velvet", "Velvet"),
    ("Brocade", "Brocade"),
    ("Linen", "Linen"),
    ("Lining", "Lining"),
    ("Lace & Trim", "Lace & Trim"),
    ("Other", "Other"),
]

INVENTORY_UNIT_CHOICES = [
    ("meter", "Meter"),
    ("yard", "Yard"),
    ("piece", "Piece"),
    ("roll", "Roll"),
    ("spool", "Spool"),
    ("kg", "Kilogram"),
]

TRANSACTION_TYPE_CHOICES = [
    ("ADD", "Stock Added"),
    ("USAGE", "Used in Order"),
    ("ADJUST_IN", "Manual Adjustment (+)"),
    ("ADJUST_OUT", "Manual Adjustment (-)"),
]


class InventoryItem(OwnerScopedModel):
    fabric_name = models.CharField(max_length=160, db_index=True)
    fabric_category = models.CharField(max_length=40, choices=FABRIC_CATEGORY_CHOICES, default="Silk", db_index=True)
    colour = models.CharField(max_length=60, blank=True, default="")
    quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    unit = models.CharField(max_length=20, choices=INVENTORY_UNIT_CHOICES, default="meter")
    purchase_price = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    supplier_name = models.CharField(max_length=160, blank=True, default="")
    minimum_stock_threshold = models.DecimalField(max_digits=12, decimal_places=2, default=5)
    notes = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["owner", "fabric_category"]),
            models.Index(fields=["owner", "fabric_name"]),
        ]
        constraints = [
            models.CheckConstraint(condition=models.Q(quantity__gte=0), name="inventory_qty_non_negative"),
            models.CheckConstraint(
                condition=models.Q(minimum_stock_threshold__gte=0),
                name="inventory_threshold_non_negative",
            ),
            models.CheckConstraint(
                condition=models.Q(purchase_price__gte=0),
                name="inventory_price_non_negative",
            ),
        ]

    @property
    def stock_status(self) -> str:
        if self.quantity <= 0:
            return "Out of Stock"
        if self.quantity <= self.minimum_stock_threshold:
            return "Low Stock"
        return "In Stock"

    def __str__(self):
        return f"{self.fabric_name} ({self.quantity} {self.unit})"


class InventoryTransaction(OwnerScopedModel):
    item = models.ForeignKey(
        InventoryItem,
        on_delete=models.CASCADE,
        related_name="transactions",
        db_index=True,
    )
    transaction_type = models.CharField(max_length=20, choices=TRANSACTION_TYPE_CHOICES, db_index=True)
    quantity_change = models.DecimalField(max_digits=12, decimal_places=2)
    balance_after = models.DecimalField(max_digits=12, decimal_places=2)
    reference_order = models.ForeignKey(
        "orders.Order",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="inventory_transactions",
    )
    notes = models.TextField(blank=True, default="")
    transaction_date = models.DateField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["owner", "item", "-created_at"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity_change__gt=0),
                name="inventory_txn_qty_positive",
            ),
            models.CheckConstraint(
                condition=models.Q(balance_after__gte=0),
                name="inventory_txn_balance_non_negative",
            ),
        ]

    def __str__(self):
        return f"{self.item.fabric_name} {self.transaction_type} {self.quantity_change}"
