from rest_framework import serializers

from core.storage import StorageServiceError, SupabaseStorageService, validate_image_upload
from .models import Design


class DesignSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(write_only=True, required=False, allow_null=True)
    image_url = serializers.SerializerMethodField()
    remove_image = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = Design
        fields = [
            "id",
            "name",
            "category",
            "description",
            "estimated_price",
            "is_available",
            "image_path",
            "image_url",
            "image",
            "remove_image",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "image_path", "image_url", "created_at", "updated_at"]

    def get_image_url(self, obj):
        return SupabaseStorageService.get_image_url(obj.image_path)

    def validate_estimated_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Estimated stitching price cannot be negative.")
        return value

    def validate_image(self, value):
        if value is not None:
            validate_image_upload(value)
        return value

    def create(self, validated_data):
        uploaded_image = validated_data.pop("image", None)
        validated_data.pop("remove_image", None)
        owner = self.context["request"].user

        image_path = ""
        if uploaded_image:
            try:
                image_path = SupabaseStorageService.upload_image(
                    uploaded_file=uploaded_image,
                    owner_id=str(owner.id),
                    folder="designs",
                )
            except StorageServiceError as exc:
                raise serializers.ValidationError({"image": str(exc)})

        return Design.objects.create(owner=owner, image_path=image_path, **validated_data)

    def update(self, instance, validated_data):
        uploaded_image = validated_data.pop("image", None)
        remove_image = validated_data.pop("remove_image", False)
        old_path = instance.image_path

        if uploaded_image:
            try:
                new_path = SupabaseStorageService.upload_image(
                    uploaded_file=uploaded_image,
                    owner_id=str(instance.owner_id),
                    folder="designs",
                )
            except StorageServiceError as exc:
                raise serializers.ValidationError({"image": str(exc)})
            instance.image_path = new_path
        elif remove_image:
            instance.image_path = ""

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if old_path and old_path != instance.image_path:
            SupabaseStorageService.delete_image(old_path)

        return instance
