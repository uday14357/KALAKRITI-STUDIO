from django.contrib import admin
from .models import Customer, CustomerMeasurement


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ("full_name", "phone", "email", "owner", "created_at")
    search_fields = ("full_name", "phone", "email")


@admin.register(CustomerMeasurement)
class CustomerMeasurementAdmin(admin.ModelAdmin):
    list_display = ("customer", "garment_type", "label", "unit", "is_default", "updated_at")
    list_filter = ("garment_type", "unit", "is_default")
