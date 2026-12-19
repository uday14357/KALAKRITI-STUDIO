from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import User


class UserSerializer(serializers.ModelSerializer):
    storage_configured = serializers.SerializerMethodField()
    database_mode = serializers.SerializerMethodField()
    storage_mode = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "boutique_name",
            "tagline",
            "phone",
            "address",
            "default_low_stock_threshold",
            "currency_symbol",
            "created_at",
            "updated_at",
            "storage_configured",
            "database_mode",
            "storage_mode",
        ]
        read_only_fields = ["id", "email", "created_at", "updated_at", "storage_configured", "database_mode", "storage_mode"]

    def get_storage_configured(self, obj):
        return settings.SUPABASE_STORAGE_CONFIGURED

    def get_database_mode(self, obj):
        return settings.DATABASE_BACKEND_LABEL

    def get_storage_mode(self, obj):
        return "supabase" if settings.SUPABASE_STORAGE_CONFIGURED else "local_dev_fallback"


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        email = attrs.get("email", "").strip().lower()
        password = attrs.get("password", "")
        user = authenticate(request=self.context.get("request"), username=email, password=password)
        if not user:
            raise serializers.ValidationError("Invalid email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This owner account is inactive. Please contact support.")
        attrs["user"] = user
        return attrs


class ProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "full_name",
            "boutique_name",
            "tagline",
            "phone",
            "address",
            "default_low_stock_threshold",
            "currency_symbol",
        ]

    def validate_default_low_stock_threshold(self, value):
        if value < 0:
            raise serializers.ValidationError("Default threshold cannot be negative.")
        return value


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        validate_password(value, self.context["request"].user)
        return value
