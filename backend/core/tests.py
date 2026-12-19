import io
from datetime import timedelta
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from customers.models import Customer, CustomerMeasurement
from designs.models import Design
from inventory.models import InventoryItem
from orders.models import Order
from payments.models import Payment


def make_test_image(name="test_design.png", fmt="PNG", size=(40, 40), color=(167, 123, 104)):
    buf = io.BytesIO()
    img = Image.new("RGB", size, color)
    img.save(buf, format=fmt)
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type=f"image/{fmt.lower()}")


class KalakritiAPITests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            email="owner@kalakriti.test",
            password="StrongPassword123!",
            full_name="Ananya Sharma",
            boutique_name="Kalakriti Studio",
        )
        self.other_owner = User.objects.create_user(
            email="other@kalakriti.test",
            password="StrongPassword123!",
            full_name="Meera Patel",
            boutique_name="Other Boutique",
        )

    def login_owner(self, user=None):
        target = user or self.owner
        self.client.force_authenticate(user=target)

    def test_auth_login_me_logout_and_unauthenticated_blocked(self):
        # Unauthenticated request rejected
        resp = self.client.get("/api/customers/")
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

        # Invalid credentials rejected
        resp = self.client.post(
            "/api/auth/login/",
            {"email": "owner@kalakriti.test", "password": "wrongpassword"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid login
        resp = self.client.post(
            "/api/auth/login/",
            {"email": "owner@kalakriti.test", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["user"]["email"], "owner@kalakriti.test")

        # Me endpoint
        resp = self.client.get("/api/auth/me/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["user"]["boutique_name"], "Kalakriti Studio")

        # Logout
        resp = self.client.post("/api/auth/logout/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        resp = self.client.get("/api/auth/me/")
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_customer_crud_duplicate_phone_and_owner_isolation(self):
        self.login_owner()
        resp = self.client.post(
            "/api/customers/",
            {"full_name": "Priya Nair", "phone": "+91 98765 43210", "email": "priya@example.com"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        customer_id = resp.data["id"]

        # Duplicate phone for same owner blocked
        dup = self.client.post(
            "/api/customers/",
            {"full_name": "Priya Duplicate", "phone": "+919876543210"},
            format="json",
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Measurement create
        m_resp = self.client.post(
            f"/api/customers/{customer_id}/measurements/",
            {"label": "Wedding Blouse", "garment_type": "Blouse", "unit": "in", "bust": "34.5", "waist": "28"},
            format="json",
        )
        self.assertEqual(m_resp.status_code, status.HTTP_201_CREATED)
        measurement_id = m_resp.data["id"]

        # Update measurement
        u_resp = self.client.put(
            f"/api/measurements/{measurement_id}/",
            {"label": "Wedding Blouse Updated", "garment_type": "Blouse", "unit": "in", "bust": "35", "waist": "28.5"},
            format="json",
        )
        self.assertEqual(u_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(u_resp.data["bust"], "35.00")

        # Owner isolation: other owner cannot see or modify
        self.login_owner(self.other_owner)
        self.assertEqual(self.client.get(f"/api/customers/{customer_id}/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get("/api/customers/").data["count"], 0)
        # Other owner CAN use the same phone number
        other_resp = self.client.post(
            "/api/customers/",
            {"full_name": "Priya Nair", "phone": "+919876543210"},
            format="json",
        )
        self.assertEqual(other_resp.status_code, status.HTTP_201_CREATED)

    def test_order_lifecycle_payments_balance_and_cancel_protection(self):
        self.login_owner()
        customer = Customer.objects.create(owner=self.owner, full_name="Kavya Rao", phone="9988776655")
        today = timezone.localdate()

        # Invalid delivery date before order date rejected
        bad_order = self.client.post(
            "/api/orders/",
            {
                "customer": str(customer.id),
                "order_date": str(today),
                "delivery_date": str(today - timedelta(days=1)),
                "items": [{"dress_type": "Blouse", "quantity": 1, "stitching_price": "1500"}],
            },
            format="json",
        )
        self.assertEqual(bad_order.status_code, status.HTTP_400_BAD_REQUEST)

        # Create valid order with advance payment
        resp = self.client.post(
            "/api/orders/",
            {
                "customer": str(customer.id),
                "order_date": str(today),
                "delivery_date": str(today + timedelta(days=7)),
                "advance_payment": "1000.00",
                "advance_payment_method": "UPI",
                "items": [
                    {
                        "dress_type": "Lehenga",
                        "quantity": 1,
                        "stitching_price": "3500.00",
                        "material_cost": "1000.00",
                        "additional_charges": "500.00",
                        "discount": "500.00",
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        order_id = resp.data["id"]
        self.assertTrue(resp.data["order_number"].startswith(f"KS-{today.year}-"))
        self.assertEqual(Decimal(resp.data["total_amount"]), Decimal("4500.00"))
        self.assertEqual(Decimal(resp.data["total_paid"]), Decimal("1000.00"))
        self.assertEqual(Decimal(resp.data["remaining_balance"]), Decimal("3500.00"))
        self.assertEqual(resp.data["payment_status"], "Partially Paid")

        # Update status
        s_resp = self.client.patch(
            f"/api/orders/{order_id}/status/",
            {"status": "Stitching", "note": "Cutting done"},
            format="json",
        )
        self.assertEqual(s_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(s_resp.data["status"], "Stitching")
        self.assertEqual(len(s_resp.data["status_history"]), 2)

        # Overpayment blocked without confirmation + reason
        over_resp = self.client.post(
            "/api/payments/",
            {
                "order": order_id,
                "amount": "4000.00",
                "payment_date": str(today),
                "payment_method": "Cash",
            },
            format="json",
        )
        self.assertEqual(over_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid subsequent payment
        pay_resp = self.client.post(
            "/api/payments/",
            {
                "order": order_id,
                "amount": "1500.00",
                "payment_date": str(today),
                "payment_method": "Bank Transfer",
                "payment_type": "Installment",
                "reference_number": "NEFT123",
            },
            format="json",
        )
        self.assertEqual(pay_resp.status_code, status.HTTP_201_CREATED)

        # Duplicate payment within 60s blocked
        dup_pay = self.client.post(
            "/api/payments/",
            {
                "order": order_id,
                "amount": "1500.00",
                "payment_date": str(today),
                "payment_method": "Bank Transfer",
                "payment_type": "Installment",
                "reference_number": "NEFT123",
            },
            format="json",
        )
        self.assertEqual(dup_pay.status_code, status.HTTP_400_BAD_REQUEST)

        # Verify order balance & dashboard today's sales (= 1000 + 1500 = 2500)
        detail = self.client.get(f"/api/orders/{order_id}/")
        self.assertEqual(Decimal(detail.data["remaining_balance"]), Decimal("2000.00"))
        dash = self.client.get("/api/dashboard/summary/")
        self.assertEqual(Decimal(dash.data["todays_sales"]), Decimal("2500.00"))
        self.assertEqual(dash.data["pending_orders"], 1)

        # Deleting order with payments is blocked (409)
        del_resp = self.client.delete(f"/api/orders/{order_id}/")
        self.assertEqual(del_resp.status_code, status.HTTP_409_CONFLICT)

        # Cancelling order preserves payment history and excludes from pending
        self.client.patch(f"/api/orders/{order_id}/status/", {"status": "Cancelled"}, format="json")
        self.assertEqual(Payment.objects.filter(order_id=order_id).count(), 2)
        dash2 = self.client.get("/api/dashboard/summary/")
        self.assertEqual(dash2.data["pending_orders"], 0)
        self.assertEqual(dash2.data["cancelled_orders"], 1)

    @override_settings(DEBUG=True, SUPABASE_STORAGE_CONFIGURED=False)
    def test_design_upload_and_validation(self):
        self.login_owner()
        # Reject invalid file type
        bad_file = SimpleUploadedFile("notes.txt", b"hello", content_type="text/plain")
        resp = self.client.post(
            "/api/designs/",
            {"name": "Bad Design", "category": "Blouse", "estimated_price": "1200", "image": bad_file},
            format="multipart",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Upload valid PNG image
        resp = self.client.post(
            "/api/designs/",
            {
                "name": "Zari Bridal Blouse",
                "category": "Blouse",
                "description": "Hand-embroidered zari work",
                "estimated_price": "2800.00",
                "is_available": True,
                "image": make_test_image("bridal.png"),
            },
            format="multipart",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        design_id = resp.data["id"]
        self.assertTrue(resp.data["image_url"].startswith("/api/media/"))

        # Other owner cannot access media URL
        media_url = resp.data["image_url"]
        self.login_owner(self.other_owner)
        self.assertEqual(self.client.get(media_url).status_code, status.HTTP_404_NOT_FOUND)

        # Original owner can fetch and delete
        self.login_owner(self.owner)
        self.assertEqual(self.client.get(media_url).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.delete(f"/api/designs/{design_id}/").status_code, status.HTTP_204_NO_CONTENT)

    def test_inventory_transactions_and_negative_stock_prevention(self):
        self.login_owner()
        resp = self.client.post(
            "/api/inventory/",
            {
                "fabric_name": "Kanjivaram Silk",
                "fabric_category": "Silk",
                "colour": "Maroon",
                "quantity": "10.00",
                "unit": "meter",
                "purchase_price": "850.00",
                "supplier_name": "Sri Looms",
                "minimum_stock_threshold": "5.00",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        item_id = resp.data["id"]
        self.assertEqual(resp.data["stock_status"], "In Stock")

        # Reject deduction greater than available
        bad_txn = self.client.post(
            f"/api/inventory/{item_id}/transactions/",
            {"transaction_type": "USAGE", "quantity_change": "15.00", "notes": "Too much"},
            format="json",
        )
        self.assertEqual(bad_txn.status_code, status.HTTP_400_BAD_REQUEST)

        # Deduct 6m -> remaining 4m -> Low Stock!
        ok_txn = self.client.post(
            f"/api/inventory/{item_id}/transactions/",
            {"transaction_type": "USAGE", "quantity_change": "6.00", "notes": "Bridal saree blouse"},
            format="json",
        )
        self.assertEqual(ok_txn.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Decimal(ok_txn.data["item"]["quantity"]), Decimal("4.00"))
        self.assertEqual(ok_txn.data["item"]["stock_status"], "Low Stock")

        # History contains opening ADD + USAGE
        hist = self.client.get(f"/api/inventory/{item_id}/transactions/")
        self.assertEqual(len(hist.data), 2)
