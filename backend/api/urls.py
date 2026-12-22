from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    DestinationViewSet,
    TourViewSet,
    ReviewViewSet,
    BookingViewSet,
    TourBookingViewSet,
    DestinationDetailAPIView,
    RegisterAPIView,
    ProfileAPIView,
    CarViewSet,
    CarBookingViewSet,
    PlaceListAPIView,
    places_nearby,
    BookingVoucherPDFView,
    TourBookingVoucherPDFView,
    CarBookingVoucherPDFView,
)

router = DefaultRouter()
router.register(r"destinations", DestinationViewSet, basename="destination")
router.register(r"tours", TourViewSet, basename="tour")
router.register(r"reviews", ReviewViewSet, basename="review")
router.register(r"bookings", BookingViewSet, basename="booking")
router.register(r"tour-bookings", TourBookingViewSet, basename="tour-booking")
router.register(r"cars", CarViewSet, basename="cars")
router.register(r"car-bookings", CarBookingViewSet, basename="car-bookings")

urlpatterns = [
    path("", include(router.urls)),

    # auth
    path("register/", RegisterAPIView.as_view(), name="register"),
    path("profile/", ProfileAPIView.as_view(), name="profile"),

    # destinations
    path(
        "destinations/<str:city_key>/detail/",
        DestinationDetailAPIView.as_view(),
        name="destination-detail",
    ),

    # places
    path("places/", PlaceListAPIView.as_view(), name="places-list"),
    path("places/nearby/", places_nearby, name="places-nearby"),

    # vouchers
    path(
        "bookings/<int:booking_id>/voucher/",
        BookingVoucherPDFView.as_view(),
        name="booking-voucher-pdf",
    ),
    path(
        "tour-bookings/<int:booking_id>/voucher/",
        TourBookingVoucherPDFView.as_view(),
        name="tour-booking-voucher-pdf",
    ),
    path(
        "car-bookings/<int:booking_id>/voucher/",
        CarBookingVoucherPDFView.as_view(),
        name="car-booking-voucher-pdf",
    ),
]