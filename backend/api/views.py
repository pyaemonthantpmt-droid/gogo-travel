import json
from math import radians, sin, cos, sqrt, atan2
from datetime import datetime
from io import BytesIO

from django.contrib.auth import get_user_model
from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from rest_framework import serializers, status, viewsets
from rest_framework.decorators import api_view
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticatedOrReadOnly, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet, ReadOnlyModelViewSet

from .models import (
    Destination,
    Place,
    RoomType,
    Tour,
    Review,
    Booking,
    BookingItem,
    TourBooking,
    Car,
    CarBooking,
)
from .serializers import (
    DestinationSerializer,
    PlaceSerializer,
    TourSerializer,
    ReviewSerializer,
    UserSerializer,
    BookingSerializer,
    TourBookingSerializer,
    CarSerializer,
    CarBookingSerializer,
)

User = get_user_model()


# =====================================================
# SIMPLE VIEWSETS
# =====================================================

class DestinationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Destination.objects.all()
    serializer_class = DestinationSerializer
    lookup_field = "city_key"
    lookup_value_regex = "[^/]+"


class TourViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = TourSerializer

    def get_queryset(self):
        qs = Tour.objects.all().order_by("-featured", "-rating")
        city = self.request.query_params.get("city")
        if city:
            qs = qs.filter(location__iexact=city)
        return qs


class ReviewViewSet(ModelViewSet):
    serializer_class = ReviewSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]
    queryset = Review.objects.all().order_by("-created_at")

    def get_queryset(self):
        qs = Review.objects.all().order_by("-created_at")
        if self.request.query_params.get("global") == "1":
            return qs.filter(place__isnull=True, tour__isnull=True)
        return qs

    def perform_create(self, serializer):
        if self.request.user and self.request.user.is_authenticated:
            serializer.save(user=self.request.user)
        else:
            serializer.save()


# =====================================================
# DESTINATION / PLACE ENDPOINTS
# =====================================================

class PlaceListAPIView(APIView):
    def get(self, request):
        city = request.query_params.get("city")
        category = request.query_params.get("category")

        qs = (
            Place.objects.select_related("destination")
            .prefetch_related("room_types")
            .filter(is_active=True)
            .order_by("order", "id")
        )

        if city:
            qs = qs.filter(destination__city_key__iexact=city)

        if category:
            qs = qs.filter(category=category)

        return Response(PlaceSerializer(qs, many=True).data)


def haversine_km(lat1, lng1, lat2, lng2):
    r = 6371.0
    dlat = radians(lat2 - lat1)
    dlng = radians(lng2 - lng1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
    c = 2 * atan2(sqrt(a), sqrt(1 - a))
    return r * c


@api_view(["GET"])
def places_nearby(request):
    place_id = request.query_params.get("place_id")
    ptype = request.query_params.get("type")
    radius_km = float(request.query_params.get("radius_km", 3))

    if not place_id:
        return Response({"detail": "place_id is required"}, status=400)

    base = (
        Place.objects.select_related("destination")
        .prefetch_related("room_types")
        .filter(id=place_id, is_active=True)
        .first()
    )
    if not base:
        return Response({"detail": "Base place not found"}, status=404)

    if base.lat is None or base.lng is None:
        return Response({"detail": "Base place has no coordinates (lat/lng)"}, status=400)

    qs = (
        Place.objects.select_related("destination")
        .prefetch_related("room_types")
        .filter(destination=base.destination, is_active=True)
    )

    if ptype:
        qs = qs.filter(category=ptype)

    base_lat = float(base.lat)
    base_lng = float(base.lng)

    tmp = []
    for x in qs:
        if x.lat is None or x.lng is None:
            continue
        d = haversine_km(base_lat, base_lng, float(x.lat), float(x.lng))
        if d <= radius_km:
            tmp.append((d, x))

    tmp.sort(key=lambda t: t[0])
    places = [p for _, p in tmp]

    return Response(PlaceSerializer(places, many=True).data)


class DestinationDetailAPIView(APIView):
    def get(self, request, city_key):
        destination = get_object_or_404(Destination, city_key=city_key)

        places = (
            Place.objects.filter(destination=destination, is_active=True)
            .select_related("destination")
            .prefetch_related("room_types")
            .order_by("order", "id")
        )

        iconic = places.filter(category="iconic")
        relaxation = places.filter(category="relaxation")
        restaurants = places.filter(category="restaurant")
        packages = Tour.objects.filter(location__iexact=city_key)

        return Response(
            {
                "iconic": PlaceSerializer(iconic, many=True).data,
                "relaxation": PlaceSerializer(relaxation, many=True).data,
                "restaurants": PlaceSerializer(restaurants, many=True).data,
                "packages": TourSerializer(packages, many=True).data,
            }
        )


# =====================================================
# AUTH / PROFILE
# =====================================================

class RegisterAPIView(APIView):
    class RegisterSerializer(serializers.Serializer):
        email = serializers.EmailField()
        password = serializers.CharField(write_only=True, min_length=6)
        first_name = serializers.CharField(required=False, allow_blank=True)
        last_name = serializers.CharField(required=False, allow_blank=True)

    def post(self, request):
        serializer = self.RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        email = data["email"]
        password = data["password"]
        first_name = data.get("first_name", "")
        last_name = data.get("last_name", "")

        if User.objects.filter(username=email).exists():
            return Response(
                {"detail": "User with that email already exists."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        User.objects.create_user(
            username=email,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )
        return Response({"detail": "User created."}, status=status.HTTP_201_CREATED)


class ProfileAPIView(APIView):
    permission_classes = [IsAuthenticated]

    class ProfileSerializer(serializers.Serializer):
        first_name = serializers.CharField(required=False, allow_blank=True)
        last_name = serializers.CharField(required=False, allow_blank=True)
        password = serializers.CharField(required=False, write_only=True, min_length=6)

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

    def put(self, request):
        serializer = self.ProfileSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = request.user
        updated = False

        if "first_name" in data:
            user.first_name = data["first_name"]
            updated = True
        if "last_name" in data:
            user.last_name = data["last_name"]
            updated = True
        if "password" in data and data["password"]:
            user.set_password(data["password"])
            updated = True

        if updated:
            user.save()
            return Response({"detail": "Profile updated."})
        return Response({"detail": "No changes provided."}, status=status.HTTP_400_BAD_REQUEST)


# =====================================================
# VOUCHER HELPERS
# =====================================================

def draw_identity_row(pdf, y, obj):
    identity_label = "Passport" if obj.identity_type == "passport" else "NRC"
    identity_value = obj.passport if obj.identity_type == "passport" else obj.nrc

    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(20 * mm, y, f"{identity_label}:")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(65 * mm, y, str(identity_value or "-"))
    return y - 7 * mm


def draw_booking_voucher(pdf, booking):
    width, height = A4
    y = height - 20 * mm

    pdf.setTitle(f"Voucher - {booking.booking_code or booking.id}")

    if booking.payment_method == "cash":
        voucher_title = "Cash on Arrival Booking Voucher"
        status_text = "Status: CASH ON ARRIVAL"
    elif booking.payment_status == "paid":
        voucher_title = "Confirmed Booking Voucher"
        status_text = "Status: PAYMENT CONFIRMED"
    else:
        voucher_title = "Booking Voucher"
        status_text = "Status: PENDING"

    pdf.setFont("Helvetica-Bold", 18)
    pdf.setFillColor(colors.HexColor("#0f4c5c"))
    pdf.drawString(20 * mm, y, "GoGo Travel Agency")

    y -= 10 * mm
    pdf.setFont("Helvetica-Bold", 14)
    pdf.setFillColor(colors.black)
    pdf.drawString(20 * mm, y, voucher_title)

    y -= 8 * mm
    pdf.setStrokeColor(colors.HexColor("#cccccc"))
    pdf.line(20 * mm, y, 190 * mm, y)

    y -= 10 * mm

    def row(label, value):
        nonlocal y
        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(20 * mm, y, f"{label}:")
        pdf.setFont("Helvetica", 10)
        pdf.drawString(65 * mm, y, str(value or "-"))
        y -= 7 * mm

    row("Booking Code", booking.booking_code)
    row("Customer Name", booking.name)
    row("Email", booking.email)
    row("Phone", booking.phone)
    y = draw_identity_row(pdf, y, booking)
    row("Destination", booking.destination.name if booking.destination else "-")
    row("Start Date", booking.start_date)
    row("End Date", booking.end_date)
    row("Persons", booking.persons)
    row("Days / Nights", f"{booking.days} Days / {booking.nights} Nights")
    row("Payment Method", booking.get_payment_method_display())
    row("Payment Status", booking.get_payment_status_display())
    row("Payment Reference", booking.payment_reference or "-")
    row("Total Amount", f"{booking.total_price_mmk:,} MMK")

    y -= 3 * mm
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(20 * mm, y, "Selected Items")
    y -= 8 * mm

    items = booking.items.select_related("place", "room_type").all()
    if items.exists():
        for idx, item in enumerate(items, start=1):
            title = item.place.title if item.place else "Unknown"
            if item.room_type:
                title = f"{title} - {item.room_type.name}"
            pdf.setFont("Helvetica", 10)
            pdf.drawString(25 * mm, y, f"{idx}. {title} x {item.quantity}")
            y -= 7 * mm
            if y < 25 * mm:
                pdf.showPage()
                y = height - 20 * mm
    else:
        pdf.setFont("Helvetica", 10)
        pdf.drawString(25 * mm, y, "No items")
        y -= 7 * mm

    y -= 8 * mm
    pdf.setFillColor(colors.HexColor("#0f4c5c"))
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(20 * mm, y, status_text)

    y -= 10 * mm
    pdf.setFillColor(colors.black)
    pdf.setFont("Helvetica", 9)

    if booking.payment_method == "cash":
        pdf.drawString(20 * mm, y, "Please pay in cash on arrival / check-in.")
        y -= 7 * mm
    elif booking.payment_method == "kbzpay" and booking.payment_status == "paid":
        pdf.drawString(20 * mm, y, "KBZPay payment has been verified by admin.")
        y -= 7 * mm

    pdf.drawString(20 * mm, y, "Contact: GoGoTravel@gmail.com | 09783804846")
    pdf.showPage()
    pdf.save()


def draw_tour_booking_voucher(pdf, booking):
    width, height = A4
    y = height - 20 * mm

    pdf.setTitle(f"Tour Voucher - {booking.id}")

    if booking.payment_method == "cash":
        voucher_title = "Cash on Arrival Tour Booking Voucher"
        status_text = "Status: CASH ON ARRIVAL"
    elif booking.payment_status == "paid":
        voucher_title = "Confirmed Tour Booking Voucher"
        status_text = "Status: PAYMENT CONFIRMED"
    else:
        voucher_title = "Tour Booking Voucher"
        status_text = "Status: PENDING"

    pdf.setFont("Helvetica-Bold", 18)
    pdf.setFillColor(colors.HexColor("#0f4c5c"))
    pdf.drawString(20 * mm, y, "GoGo Travel Agency")

    y -= 10 * mm
    pdf.setFont("Helvetica-Bold", 14)
    pdf.setFillColor(colors.black)
    pdf.drawString(20 * mm, y, voucher_title)

    y -= 8 * mm
    pdf.line(20 * mm, y, 190 * mm, y)

    y -= 10 * mm

    def row(label, value):
        nonlocal y
        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(20 * mm, y, f"{label}:")
        pdf.setFont("Helvetica", 10)
        pdf.drawString(65 * mm, y, str(value or "-"))
        y -= 7 * mm

    row("Booking ID", booking.id)
    row("Tour", booking.tour.title if booking.tour else "-")
    row("Name", booking.name)
    row("Email", booking.email)
    row("Phone", booking.phone)
    y = draw_identity_row(pdf, y, booking)
    row("Travelers", booking.travelers)
    row("Start Date", booking.start_date)
    row("End Date", booking.end_date)
    row("Payment Method", booking.get_payment_method_display())
    row("Payment Status", booking.get_payment_status_display())
    row("Payment Reference", booking.payment_reference or "-")

    y -= 8 * mm
    pdf.drawString(20 * mm, y, status_text)

    pdf.showPage()
    pdf.save()


def draw_car_booking_voucher(pdf, booking):
    width, height = A4
    y = height - 20 * mm

    pdf.setTitle(f"Car Voucher - {booking.id}")

    if booking.payment_method == "cash":
        voucher_title = "Cash on Arrival Car Rental Voucher"
        status_text = "Status: CASH ON ARRIVAL"
    elif booking.payment_status == "paid":
        voucher_title = "Confirmed Car Rental Voucher"
        status_text = "Status: PAYMENT CONFIRMED"
    else:
        voucher_title = "Car Rental Voucher"
        status_text = "Status: PENDING"

    pdf.setFont("Helvetica-Bold", 18)
    pdf.setFillColor(colors.HexColor("#0f4c5c"))
    pdf.drawString(20 * mm, y, "GoGo Travel Agency")

    y -= 10 * mm
    pdf.setFont("Helvetica-Bold", 14)
    pdf.setFillColor(colors.black)
    pdf.drawString(20 * mm, y, voucher_title)

    y -= 8 * mm
    pdf.line(20 * mm, y, 190 * mm, y)

    y -= 10 * mm

    def row(label, value):
        nonlocal y
        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(20 * mm, y, f"{label}:")
        pdf.setFont("Helvetica", 10)
        pdf.drawString(65 * mm, y, str(value or "-"))
        y -= 7 * mm

    row("Booking ID", booking.id)
    row("Customer Name", booking.name)
    row("Email", booking.email)
    row("Phone", booking.phone)
    y = draw_identity_row(pdf, y, booking)
    row("Car", booking.car.name if booking.car else "-")
    row("Brand", booking.car.brand if booking.car else "-")
    row("Pickup Location", booking.pickup_location)
    row("Pickup Date", booking.pickup_date)
    row("Days", booking.days)
    row("Payment Method", booking.get_payment_method_display())
    row("Payment Status", booking.get_payment_status_display())
    row("Payment Reference", booking.payment_reference or "-")

    if booking.pickup_map_url:
        row("Google Map", booking.pickup_map_url)

    total_price = (booking.car.price_per_day_mmk if booking.car else 0) * booking.days
    row("Total Amount", f"{total_price:,} MMK")

    y -= 8 * mm
    pdf.setFillColor(colors.HexColor("#0f4c5c"))
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(20 * mm, y, status_text)

    y -= 10 * mm
    pdf.setFillColor(colors.black)
    pdf.setFont("Helvetica", 9)

    if booking.payment_method == "cash":
        pdf.drawString(20 * mm, y, "Please pay in cash on arrival.")
    elif booking.payment_method == "kbzpay" and booking.payment_status == "paid":
        pdf.drawString(20 * mm, y, "KBZPay payment has been verified by admin.")

    pdf.showPage()
    pdf.save()


# =====================================================
# BOOKING (PLAN JOURNEY)
# =====================================================

class BookingViewSet(viewsets.ModelViewSet):
    serializer_class = BookingSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return Booking.objects.filter(user=self.request.user).order_by("-created_at")

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        items_raw = request.data.get("items")

        if isinstance(items_raw, str):
            try:
                items = json.loads(items_raw)
            except Exception:
                return Response({"items": ["Invalid JSON format."]}, status=400)
        else:
            items = items_raw

        if not items:
            return Response({"items": ["This field is required."]}, status=400)

        payload = {
            "name": request.data.get("name"),
            "email": request.data.get("email"),
            "phone": request.data.get("phone"),
            "identity_type": request.data.get("identity_type", "nrc"),
            "nrc_state_code": request.data.get("nrc_state_code"),
            "nrc_township_code": request.data.get("nrc_township_code"),
            "nrc_citizen_type": request.data.get("nrc_citizen_type"),
            "nrc_number": request.data.get("nrc_number"),
            "passport_country": request.data.get("passport_country"),
            "passport_number": request.data.get("passport_number"),
            "note": request.data.get("note", ""),
            "persons": request.data.get("persons"),
            "start_date": request.data.get("start_date"),
            "end_date": request.data.get("end_date"),
            "payment_method": request.data.get("payment_method", "cash"),
            "payment_reference": request.data.get("payment_reference", ""),
            "payment_screenshot": request.FILES.get("payment_screenshot"),
            "items": items,
        }

        serializer = self.get_serializer(data=payload)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        validated_items = validated.pop("items", [])

        first_place = Place.objects.select_related("destination").get(
            id=validated_items[0]["place_id"]
        )
        destination = first_place.destination

        s = validated.get("start_date")
        e = validated.get("end_date")
        days = 1
        nights = 0

        if s and e:
            days = (e - s).days + 1
            if days < 1:
                days = 1
            nights = max(0, days - 1)

        booking = Booking.objects.create(
            user=request.user,
            destination=destination,
            days=days,
            nights=nights,
            total_price_mmk=0,
            **validated,
        )

        total_price = 0
        booking_items = []

        for item in validated_items:
            place = Place.objects.get(id=item["place_id"])
            room_type_id = item.get("room_type_id")
            qty = item.get("quantity", 1)

            if room_type_id is not None:
                room_type = RoomType.objects.get(id=room_type_id, place=place)
                price = room_type.price_mmk or 0
            else:
                room_type = None
                price = place.price_mmk or 0

            total_price += price * qty
            booking_items.append(
                BookingItem(
                    booking=booking,
                    place=place,
                    room_type=room_type,
                    quantity=qty,
                )
            )

        BookingItem.objects.bulk_create(booking_items)

        booking.total_price_mmk = total_price
        booking.save(update_fields=["total_price_mmk"])

        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class BookingVoucherPDFView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, booking_id):
        booking = get_object_or_404(Booking, id=booking_id, user=request.user)

        if booking.payment_method == "kbzpay" and booking.payment_status != "paid":
            return Response(
                {"detail": "Voucher is only available after admin confirms KBZPay payment."},
                status=400,
            )

        buffer = BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        draw_booking_voucher(pdf, booking)

        buffer.seek(0)
        filename = f"{booking.booking_code or 'booking'}_voucher.pdf"
        return FileResponse(buffer, as_attachment=True, filename=filename)


# =====================================================
# TOUR BOOKING
# =====================================================

class TourBookingViewSet(ModelViewSet):
    serializer_class = TourBookingSerializer
    queryset = TourBooking.objects.all().order_by("-created_at")
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return TourBooking.objects.filter(user=self.request.user).order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class TourBookingVoucherPDFView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, booking_id):
        booking = get_object_or_404(
            TourBooking.objects.select_related("tour"),
            id=booking_id,
            user=request.user,
        )

        if booking.payment_method == "kbzpay" and booking.payment_status != "paid":
            return Response(
                {"detail": "Voucher only available after admin confirms payment."},
                status=400,
            )

        buffer = BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        draw_tour_booking_voucher(pdf, booking)

        buffer.seek(0)
        return FileResponse(
            buffer,
            as_attachment=True,
            filename=f"tour_booking_{booking.id}_voucher.pdf",
        )


# =====================================================
# CAR BOOKING
# =====================================================

class CarViewSet(ReadOnlyModelViewSet):
    queryset = Car.objects.all().order_by("-id")
    serializer_class = CarSerializer


class CarBookingViewSet(ModelViewSet):
    serializer_class = CarBookingSerializer
    queryset = CarBooking.objects.all().order_by("-created_at")
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return CarBooking.objects.filter(user=self.request.user).order_by("-created_at")

    def create(self, request, *args, **kwargs):
        start_date = request.data.get("start_date")
        end_date = request.data.get("end_date")

        if not start_date or not end_date:
            return Response({"detail": "start_date and end_date are required."}, status=400)

        try:
            s = datetime.strptime(start_date, "%Y-%m-%d").date()
            e = datetime.strptime(end_date, "%Y-%m-%d").date()
        except ValueError:
            return Response({"detail": "Invalid date format. Use YYYY-MM-DD."}, status=400)

        if e <= s:
            return Response({"detail": "End date must be after start date."}, status=400)

        payload = {
    "car": request.data.get("car"),
    "name": request.data.get("name"),
    "email": request.data.get("email"),
    "phone": request.data.get("phone"),

    "identity_type": request.data.get("identity_type", "nrc"),

    "nrc_state_code": request.data.get("nrc_state_code", ""),
    "nrc_township_code": request.data.get("nrc_township_code", ""),
    "nrc_citizen_type": request.data.get("nrc_citizen_type", ""),
    "nrc_number": request.data.get("nrc_number", ""),

    "passport_country": request.data.get("passport_country", ""),
    "passport_number": request.data.get("passport_number", ""),

    "pickup_location": request.data.get("pickup_location", ""),
    "pickup_lat": request.data.get("pickup_lat") or None,
    "pickup_lng": request.data.get("pickup_lng") or None,
    "pickup_map_url": request.data.get("pickup_map_url", ""),

    "pickup_date": s,
    "days": (e - s).days,

    "payment_method": request.data.get("payment_method", "cash"),
    "payment_reference": request.data.get("payment_reference", ""),
    "payment_screenshot": request.FILES.get("payment_screenshot"),
    "note": request.data.get("note", ""),
}

        serializer = self.get_serializer(data=payload)
        serializer.is_valid(raise_exception=True)
        serializer.save(user=request.user)

        return Response(serializer.data, status=status.HTTP_201_CREATED)


class CarBookingVoucherPDFView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, booking_id):
        booking = get_object_or_404(
            CarBooking.objects.select_related("car"),
            id=booking_id,
            user=request.user,
        )

        if booking.payment_method == "kbzpay" and booking.payment_status != "paid":
            return Response(
                {"detail": "Voucher only available after admin confirms payment."},
                status=400,
            )

        buffer = BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        draw_car_booking_voucher(pdf, booking)

        buffer.seek(0)
        return FileResponse(
            buffer,
            as_attachment=True,
            filename=f"car_booking_{booking.id}_voucher.pdf",
        )