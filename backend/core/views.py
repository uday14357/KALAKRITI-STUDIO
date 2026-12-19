import mimetypes
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, Http404
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    return Response(
        {
            "status": "ok",
            "app": "Kalakriti Studio API",
            "database_mode": settings.DATABASE_BACKEND_LABEL,
            "storage_mode": "supabase" if settings.SUPABASE_STORAGE_CONFIGURED else "local_dev_fallback",
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def serve_local_media(request, file_path: str):
    """
    Serve local development images ONLY to the authenticated owner whose UUID
    matches the first path segment (`<owner_id>/...`).
    """
    if not settings.DEBUG:
        raise Http404

    media_root = Path(settings.MEDIA_ROOT).resolve()
    full_path = (media_root / file_path).resolve()

    if not str(full_path).startswith(str(media_root)) or not full_path.is_file():
        raise Http404

    # Enforce owner isolation even in local dev media serving
    first_segment = Path(file_path).parts[0] if Path(file_path).parts else ""
    if first_segment != str(request.user.id):
        raise Http404

    content_type, _ = mimetypes.guess_type(str(full_path))
    return FileResponse(open(full_path, "rb"), content_type=content_type or "application/octet-stream")
