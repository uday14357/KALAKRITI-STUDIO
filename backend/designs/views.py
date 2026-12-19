from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated

from core.permissions import IsOwner
from core.storage import SupabaseStorageService
from .models import Design
from .serializers import DesignSerializer


class DesignListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = DesignSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ["category", "is_available"]
    search_fields = ["name", "description", "category"]
    ordering_fields = ["name", "estimated_price", "created_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return Design.objects.filter(owner=self.request.user)


class DesignDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsOwner]
    serializer_class = DesignSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return Design.objects.filter(owner=self.request.user)

    def perform_destroy(self, instance):
        old_path = instance.image_path
        instance.delete()
        if old_path:
            SupabaseStorageService.delete_image(old_path)
