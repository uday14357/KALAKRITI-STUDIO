from django.contrib import admin
from .models import InventoryItem, InventoryTransaction


@admin.register(InventoryItem)
class InventoryItemAdmin(admin.ModelAdmin):
    list_display = ("fabric_name", "fabric_category", "colour", "quantity", "unit", "minimum_stock_threshold")
    list_filter = ("fabric_category", "unit")
    search_fields = ("fabric_name", "supplier_name", "colour")


@admin.register(InventoryTransaction)
class InventoryTransactionAdmin(admin.ModelAdmin):
    list_display = ("item", "transaction_type", "quantity_change", "balance_after", "created_at")
    list_filter = ("transaction_type",)
