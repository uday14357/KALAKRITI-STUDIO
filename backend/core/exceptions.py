import logging
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.db.models.deletion import ProtectedError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger("kalakriti.api")


def custom_exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        detail = exc.message_dict if hasattr(exc, "message_dict") else exc.messages
        return Response(
            {"error": "Validation error.", "details": detail},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if isinstance(exc, ProtectedError):
        return Response(
            {
                "error": "This record cannot be deleted because financial or order history depends on it. "
                "Consider cancelling or archiving it instead."
            },
            status=status.HTTP_409_CONFLICT,
        )

    if isinstance(exc, IntegrityError):
        logger.warning("Database integrity error in %s: %s", context.get("view"), exc)
        return Response(
            {"error": "A database constraint was violated. Please check for duplicate or invalid values."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    response = exception_handler(exc, context)
    if response is not None:
        if isinstance(response.data, dict) and "detail" in response.data:
            message = response.data.get("detail")
            response.data = {"error": str(message)}
        elif isinstance(response.data, dict) and "error" not in response.data:
            response.data = {"error": "Please review the highlighted fields.", "details": response.data}
        return response

    logger.exception("Unhandled API exception in %s", context.get("view"), exc_info=exc)
    return Response(
        {"error": "An unexpected server error occurred. Please try again."},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
