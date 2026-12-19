import logging
import mimetypes
import os
import uuid
from pathlib import Path
from urllib.parse import quote

import requests
from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

logger = logging.getLogger("kalakriti.storage")


def validate_image_upload(uploaded_file) -> tuple[str, str]:
    """Validate uploaded image size, extension, content type, and real image bytes."""
    max_bytes = settings.MAX_IMAGE_UPLOAD_MB * 1024 * 1024
    if uploaded_file.size > max_bytes:
        raise ValidationError(f"Image size must not exceed {settings.MAX_IMAGE_UPLOAD_MB} MB.")

    ext = Path(uploaded_file.name).suffix.lower()
    if ext not in settings.ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError("Only JPG, JPEG, PNG, and WebP images are allowed.")

    content_type = (uploaded_file.content_type or mimetypes.guess_type(uploaded_file.name)[0] or "").lower()
    if content_type == "image/jpg":
        content_type = "image/jpeg"
    if content_type not in settings.ALLOWED_IMAGE_CONTENT_TYPES:
        raise ValidationError("Unsupported image format. Please upload a JPG, PNG, or WebP file.")

    try:
        uploaded_file.seek(0)
        with Image.open(uploaded_file) as img:
            img.verify()
        uploaded_file.seek(0)
    except (UnidentifiedImageError, OSError, ValueError):
        raise ValidationError("The uploaded file is not a valid image.")

    return ext, content_type


class StorageServiceError(Exception):
    pass


class SupabaseStorageService:
    """
    Secure backend-only storage service for Supabase Storage (private bucket).
    Falls back to protected local filesystem storage ONLY when DEBUG=True and
    Supabase Storage credentials have not been configured yet.
    """

    @staticmethod
    def is_supabase_configured() -> bool:
        return bool(settings.SUPABASE_STORAGE_CONFIGURED)

    @staticmethod
    def _headers(content_type: str | None = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
            "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
        }
        if content_type:
            headers["Content-Type"] = content_type
        return headers

    @classmethod
    def upload_image(cls, *, uploaded_file, owner_id: str, folder: str) -> str:
        ext, content_type = validate_image_upload(uploaded_file)
        object_name = f"{uuid.uuid4().hex}{ext}"
        storage_path = f"{owner_id}/{folder}/{object_name}"

        if cls.is_supabase_configured():
            encoded_path = quote(storage_path, safe="/")
            url = f"{settings.SUPABASE_URL}/storage/v1/object/{settings.SUPABASE_STORAGE_BUCKET}/{encoded_path}"
            uploaded_file.seek(0)
            try:
                resp = requests.post(
                    url,
                    headers={**cls._headers(content_type), "x-upsert": "false"},
                    data=uploaded_file.read(),
                    timeout=30,
                )
            except requests.RequestException as exc:
                logger.error("Supabase storage upload failed: %s", exc)
                raise StorageServiceError("Unable to upload image to storage right now.") from exc

            if resp.status_code not in (200, 201):
                logger.error("Supabase storage upload error (%s): %s", resp.status_code, resp.text)
                raise StorageServiceError("Image upload failed at the storage provider.")
            return storage_path

        if not settings.DEBUG:
            raise StorageServiceError(
                "Supabase Storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, "
                "and SUPABASE_STORAGE_BUCKET."
            )

        # Local development fallback (protected behind authenticated /api/media/ route)
        target_path = Path(settings.MEDIA_ROOT) / storage_path
        target_path.parent.mkdir(parents=True, exist_ok=True)
        uploaded_file.seek(0)
        with open(target_path, "wb") as destination:
            for chunk in uploaded_file.chunks():
                destination.write(chunk)
        return storage_path

    @classmethod
    def get_image_url(cls, storage_path: str | None) -> str | None:
        if not storage_path:
            return None

        if cls.is_supabase_configured():
            encoded_path = quote(storage_path, safe="/")
            sign_url = f"{settings.SUPABASE_URL}/storage/v1/object/sign/{settings.SUPABASE_STORAGE_BUCKET}/{encoded_path}"
            try:
                resp = requests.post(
                    sign_url,
                    headers=cls._headers("application/json"),
                    json={"expiresIn": settings.SUPABASE_SIGNED_URL_EXPIRES_IN},
                    timeout=10,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    signed_path = data.get("signedURL") or data.get("signedUrl")
                    if signed_path:
                        if signed_path.startswith("http"):
                            return signed_path
                        return f"{settings.SUPABASE_URL}/storage/v1{signed_path}"
                logger.warning("Failed to sign Supabase URL (%s): %s", resp.status_code, resp.text)
            except requests.RequestException as exc:
                logger.warning("Error signing Supabase URL: %s", exc)
            return None

        if settings.DEBUG:
            return f"/api/media/{quote(storage_path, safe='/')}"
        return None

    @classmethod
    def delete_image(cls, storage_path: str | None) -> None:
        if not storage_path:
            return

        if cls.is_supabase_configured():
            encoded_path = quote(storage_path, safe="/")
            url = f"{settings.SUPABASE_URL}/storage/v1/object/{settings.SUPABASE_STORAGE_BUCKET}/{encoded_path}"
            try:
                requests.delete(url, headers=cls._headers(), timeout=10)
            except requests.RequestException as exc:
                logger.warning("Failed deleting Supabase object %s: %s", storage_path, exc)
            return

        if settings.DEBUG:
            target = (Path(settings.MEDIA_ROOT) / storage_path).resolve()
            media_root = Path(settings.MEDIA_ROOT).resolve()
            if str(target).startswith(str(media_root)) and target.exists():
                try:
                    os.remove(target)
                except OSError:
                    pass
