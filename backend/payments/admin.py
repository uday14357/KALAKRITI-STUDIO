from django.contrib import admin
from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("order", "customer", "amount", "payment_method", "payment_type", "payment_date", "status")
    list_filter = ("payment_method", "payment_type", "payment_date")
    search_fields = ("order__order_number", "customer__full_name", "reference_number")
