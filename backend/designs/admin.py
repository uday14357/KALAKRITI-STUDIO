from django.contrib import admin
from .models import Design


@admin.register(Design)
class DesignAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "estimated_price", "is_available", "owner", "created_at")
    list_filter = ("category", "is_available")
    search_fields = ("name", "description")
