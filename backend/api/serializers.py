import re
from django.contrib.auth import get_user_model
from rest_framework import serializers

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

User = get_user_model()

# -----------------------------
# REGEX
# -----------------------------
PHONE_REGEX = re.compile(r"^09\d{7,9}$")
NRC_REGEX = re.compile(r"^(0?[1-9]|1[0-4])\/[A-Za-z]{3,10}\((N|E|P|F)\)\d{6}$")
PASSPORT_REGEX = re.compile(r"^[A-Z0-9][A-Z0-9\-]{5,20}$")


# -----------------------------
# HELPERS
# -----------------------------
def build_nrc(state, township, citizen, number):
    if not all([state, township, citizen, number]):
        return ""
    return f"{state}/{township}({citizen}){number}"


def build_passport(country, number):
    if not number:
        return ""
    return f"{country}-{number}" if country else number


# -----------------------------
# USER
# -----------------------------
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name"]
        read_only_fields = ["id", "username", "email"]


# -----------------------------
# ROOM
# -----------------------------
class RoomTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoomType
        fields = [
            "id",
            "name",
            "price_mmk",
            "capacity",
            "quantity",
            "inventory_type",
            "order",
        ]


# -----------------------------
# PLACE
# -----------------------------
class PlaceSerializer(serializers.ModelSerializer):
    city_key = serializers.CharField(source="destination.city_key", read_only=True)
    destination_name = serializers.CharField(source="destination.name", read_only=True)
    room_types = RoomTypeSerializer(many=True, read_only=True)
    amenities = serializers.SerializerMethodField()

    def get_amenities(self, obj):
        text = getattr(obj, "amenities", "") or ""
        return [line.strip() for line in text.splitlines() if line.strip()]

    class Meta:
        model = Place
        fields = "__all__"


# -----------------------------
# DESTINATION
# -----------------------------
class DestinationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Destination
        fields = "__all__"


# -----------------------------
# TOUR
# -----------------------------
class TourSerializer(serializers.ModelSerializer):
    places_to_visit = serializers.SerializerMethodField()
    services_included = serializers.SerializerMethodField()

    def split_lines(self, text):
        return [line.strip() for line in (text or "").splitlines() if line.strip()]

    def get_places_to_visit(self, obj):
        return self.split_lines(obj.places_to_visit)

    def get_services_included(self, obj):
        return self.split_lines(obj.services_included)

    class Meta:
        model = Tour
        fields = "__all__"


# -----------------------------
# REVIEW
# -----------------------------
class ReviewSerializer(serializers.ModelSerializer):
    user = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = "__all__"

    def get_user(self, obj):
        if not obj.user:
            return None
        return obj.user.get_full_name() or obj.user.username


# -----------------------------
# SHARED IDENTITY MIXIN
# -----------------------------
class IdentityValidationMixin:
    def validate_phone(self, value):
        if not PHONE_REGEX.match(value):
            raise serializers.ValidationError("Invalid phone format.")
        return value

    def validate_identity(self, attrs):
        identity_type = attrs.get("identity_type", "nrc")

        if identity_type == "passport":
            country = attrs.get("passport_country", "").upper()
            number = attrs.get("passport_number", "").upper()

            if not number:
                raise serializers.ValidationError({"passport_number": "Required"})

            if not PASSPORT_REGEX.match(number):
                raise serializers.ValidationError({"passport_number": "Invalid format"})

            attrs["passport"] = build_passport(country, number)

            # clear NRC
            attrs["nrc"] = ""

        else:
            state = attrs.get("nrc_state_code")
            township = attrs.get("nrc_township_code")
            citizen = attrs.get("nrc_citizen_type")
            number = attrs.get("nrc_number")

            full = build_nrc(state, township, citizen, number)

            if not full or not NRC_REGEX.match(full):
                raise serializers.ValidationError({"nrc": "Invalid NRC format"})

            attrs["nrc"] = full

            # clear passport
            attrs["passport"] = ""

        return attrs

    def validate_payment(self, attrs):
        method = attrs.get("payment_method", "cash")

        if method == "kbzpay":
            if not attrs.get("payment_reference"):
                raise serializers.ValidationError({"payment_reference": "Required"})
            if not attrs.get("payment_screenshot"):
                raise serializers.ValidationError({"payment_screenshot": "Required"})

        return attrs


# -----------------------------
# BOOKING ITEM
# -----------------------------
class BookingItemInputSerializer(serializers.Serializer):
    place_id = serializers.IntegerField()
    room_type_id = serializers.IntegerField(required=False, allow_null=True)
    quantity = serializers.IntegerField(default=1)


# -----------------------------
# MAIN BOOKING
# -----------------------------
class BookingSerializer(IdentityValidationMixin, serializers.ModelSerializer):
    items = BookingItemInputSerializer(many=True, write_only=True)

    class Meta:
        model = Booking
        fields = "__all__"
        read_only_fields = [
            "booking_code",
            "destination",
            "total_price_mmk",
            "days",
            "nights",
            "payment_status",
        ]

    def validate(self, attrs):
        attrs = self.validate_identity(attrs)
        attrs = self.validate_payment(attrs)

        s = attrs.get("start_date")
        e = attrs.get("end_date")

        if s and e and e < s:
            raise serializers.ValidationError("End date must be after start date.")

        return attrs


# -----------------------------
# TOUR BOOKING
# -----------------------------
class TourBookingSerializer(IdentityValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = TourBooking
        fields = "__all__"
        read_only_fields = ("user", "payment_status")

    def validate(self, attrs):
        attrs = self.validate_identity(attrs)
        attrs = self.validate_payment(attrs)

        s = attrs.get("start_date")
        e = attrs.get("end_date")

        if s and e and e < s:
            raise serializers.ValidationError("End date must be after start date.")

        return attrs


# -----------------------------
# CAR
# -----------------------------
class CarSerializer(serializers.ModelSerializer):
    class Meta:
        model = Car
        fields = "__all__"


# -----------------------------
# CAR BOOKING
# -----------------------------
class CarBookingSerializer(IdentityValidationMixin, serializers.ModelSerializer):
    class Meta:
        model = CarBooking
        fields = "__all__"
        read_only_fields = ("user", "payment_status", "created_at")

    def validate(self, attrs):
        attrs = self.validate_identity(attrs)
        attrs = self.validate_payment(attrs)

        lat = attrs.get("pickup_lat")
        lng = attrs.get("pickup_lng")

        if (lat and not lng) or (lng and not lat):
            raise serializers.ValidationError("Both lat and lng required")

        return attrs