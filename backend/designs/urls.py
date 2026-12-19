from django.urls import path

from .views import DesignDetailView, DesignListCreateView

urlpatterns = [
    path("designs/", DesignListCreateView.as_view(), name="design-list"),
    path("designs/<uuid:pk>/", DesignDetailView.as_view(), name="design-detail"),
]
