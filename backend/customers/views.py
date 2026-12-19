from django.db.models import Count, Max
from rest_framework import generics, status
from rest_framework.exceptions import NotFound
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.permissions import IsOwner
from .models import Customer, CustomerMeasurement
from .serializers import (
    CustomerDetailSerializer,
    CustomerListSerializer,
    CustomerMeasurementSerializer,
)


class CustomerListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CustomerListSerializer
    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ["full_name", "phone", "email"]
    ordering_fields = ["full_name", "created_at", "last_order_date", "total_orders"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return (
            Customer.objects.filter(owner=self.request.user)
            .annotate(
                total_orders=Count("orders", distinct=True),
                last_order_date=Max("orders__order_date"),
            )
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class CustomerDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsOwner]
    serializer_class = CustomerDetailSerializer

    def get_queryset(self):
        return (
            Customer.objects.filter(owner=self.request.user)
            .annotate(
                total_orders=Count("orders", distinct=True),
                last_order_date=Max("orders__order_date"),
            )
            .prefetch_related("measurements")
        )


class CustomerMeasurementListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CustomerMeasurementSerializer
    pagination_class = None

    def get_customer(self):
        try:
            return Customer.objects.get(pk=self.kwargs["customer_id"], owner=self.request.user)
        except Customer.DoesNotExist:
            raise NotFound("Customer not found.")

    def get_queryset(self):
        customer = self.get_customer()
        return CustomerMeasurement.objects.filter(owner=self.request.user, customer=customer)

    def perform_create(self, serializer):
        customer = self.get_customer()
        if serializer.validated_data.get("is_default"):
            CustomerMeasurement.objects.filter(
                owner=self.request.user,
                customer=customer,
                garment_type=serializer.validated_data.get("garment_type", "Blouse"),
            ).update(is_default=False)
        serializer.save(owner=self.request.user, customer=customer)


class MeasurementDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated, IsOwner]
    serializer_class = CustomerMeasurementSerializer

    def get_queryset(self):
        return CustomerMeasurement.objects.filter(owner=self.request.user)

    def perform_update(self, serializer):
        instance = self.get_object()
        if serializer.validated_data.get("is_default"):
            garment_type = serializer.validated_data.get("garment_type", instance.garment_type)
            CustomerMeasurement.objects.filter(
                owner=self.request.user,
                customer=instance.customer,
                garment_type=garment_type,
            ).exclude(pk=instance.pk).update(is_default=False)
        serializer.save()
