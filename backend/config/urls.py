from django.contrib import admin
from django.urls import include, path

from core.views import health_check, serve_local_media

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("customers.urls")),
    path("api/", include("designs.urls")),
    path("api/", include("inventory.urls")),
    path("api/", include("orders.urls")),
    path("api/", include("payments.urls")),
    path("api/media/<path:file_path>", serve_local_media, name="serve-local-media"),
]
