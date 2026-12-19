from rest_framework.permissions import BasePermission


class IsOwner(BasePermission):
    """Ensure the authenticated boutique owner can only access their own records."""

    def has_object_permission(self, request, view, obj):
        return hasattr(obj, "owner_id") and obj.owner_id == request.user.id
