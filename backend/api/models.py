from django.db import models
from django.contrib.auth import get_user_model
from django.conf import settings
import uuid

User = get_user_model()


def generate_booking_code():
    return f"GOGO-{uuid.uuid4().hex[:10].upper()}"


class Destination(models.Model):
    name = models.CharField(max_length=200)
    city_key = models.CharField(max_length=50, unique=True)
    area = models.CharField(max_length=100, blank=True)
    description = models.TextField(blank=True)
    image = models.URLField(blank=True)

    def __str__(self):
        return self.name


class Place(models.Model):
    CATEGORY_CHOICES = [
        ("iconic", "Iconic"),
        ("relaxation", "Relaxation"),
        ("restaurant", "Restaurant"),
        ("other", "Other"),
    ]

    destination = models.ForeignKey(
        Destination,
        related_name="places",
        on_delete=models.CASCADE,
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    image = models.URLField(blank=True)

    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES, default="iconic")
    order = models.IntegerField(default=0)
    price_mmk = models.PositiveIntegerField(default=0)
    nights = models.PositiveIntegerField(default=0)

    phone = models.CharField(max_length=50, blank=True)
    rating = models.DecimalField(max_digits=3, decimal_places=1, default=0.0)

    lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    amenities = models.TextField(
        blank=True,
        default="",
        help_text="One amenity per line, e.g. Breakfast included, Free WiFi, Air conditioning",
    )

    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.destination.city_key} - {self.title[:40]}"


class RoomType(models.Model):
    INVENTORY_TYPE_CHOICES = [
        ("beds", "Beds"),
        ("rooms", "Rooms"),
    ]

    place = models.ForeignKey(Place, related_name="room_types", on_delete=models.CASCADE)
    name = models.CharField(max_length=100)
    price_mmk = models.PositiveIntegerField(default=0)
    capacity = models.PositiveIntegerField(default=1, help_text="How many guests can stay")
    quantity = models.PositiveIntegerField(default=1, help_text="How many beds or rooms are available")
    inventory_type = models.CharField(
        max_length=10,
        choices=INVENTORY_TYPE_CHOICES,
        default="rooms",
        help_text="Use 'beds' for dorms and 'rooms' for private rooms",
    )
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.place.title} - {self.name}"


class Tour(models.Model):
    location = models.CharField(max_length=255)
    title = models.CharField(max_length=255)
    rating = models.IntegerField(default=0)
    reviews = models.IntegerField(default=0)
    duration = models.CharField(max_length=100)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    image = models.URLField(blank=True, null=True)
    discount = models.CharField(max_length=100, blank=True, null=True)
    featured = models.BooleanField(default=False)
    max_people = models.PositiveIntegerField(
        default=1,
        help_text="Maximum number of people allowed for this tour package",
    )

    places_to_visit = models.TextField(blank=True, help_text="One item per line")
    services_included = models.TextField(blank=True, help_text="One item per line")

    def __str__(self):
        return self.title


class Review(models.Model):
    place = models.ForeignKey(
        Place,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="place_reviews",
    )
    tour = models.ForeignKey(
        Tour,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="tour_reviews",
    )
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    rating = models.IntegerField(default=5)
    comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Review #{self.id} ({self.rating})"


class IdentityMixin(models.Model):
    IDENTITY_TYPE_CHOICES = [
        ("nrc", "NRC"),
        ("passport", "Passport"),
    ]

    identity_type = models.CharField(
        max_length=20,
        choices=IDENTITY_TYPE_CHOICES,
        default="nrc",
    )

    # final combined values
    nrc = models.CharField(max_length=30, blank=True, default="")
    passport = models.CharField(max_length=50, blank=True, default="")

    # NRC structured parts
    nrc_state_code = models.CharField(max_length=2, blank=True, default="")
    nrc_township_code = models.CharField(max_length=10, blank=True, default="")
    nrc_citizen_type = models.CharField(max_length=3, blank=True, default="")
    nrc_number = models.CharField(max_length=6, blank=True, default="")

    # Passport structured parts
    passport_country = models.CharField(max_length=10, blank=True, default="")
    passport_number = models.CharField(max_length=30, blank=True, default="")

    class Meta:
        abstract = True

    def identity_display(self):
        if self.identity_type == "passport":
            return self.passport or self.passport_number or "-"
        return self.nrc or "-"


class Booking(IdentityMixin, models.Model):
    PAYMENT_METHOD_CHOICES = [
        ("cash", "Cash on Arrival"),
        ("kbzpay", "KBZPay"),
    ]

    PAYMENT_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("failed", "Failed"),
    ]

    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)

    booking_code = models.CharField(
        max_length=30,
        unique=True,
        default=generate_booking_code,
        editable=False,
    )
    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=50)
    note = models.TextField(blank=True)
    destination = models.ForeignKey(Destination, on_delete=models.SET_NULL, null=True, blank=True)

    persons = models.PositiveSmallIntegerField(default=1)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)

    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHOD_CHOICES,
        default="cash",
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS_CHOICES,
        default="pending",
    )
    payment_reference = models.CharField(max_length=100, blank=True, default="")
    payment_screenshot = models.ImageField(
        upload_to="payments/",
        null=True,
        blank=True,
    )

    total_price_mmk = models.PositiveIntegerField(default=0)
    nights = models.PositiveIntegerField(default=0)
    days = models.PositiveIntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        code = self.booking_code or f"#{self.id}"
        return f"Booking {code} - {self.name} - {self.total_price_mmk} MMK"


class BookingItem(models.Model):
    booking = models.ForeignKey(Booking, related_name="items", on_delete=models.CASCADE)
    place = models.ForeignKey(Place, on_delete=models.CASCADE)
    room_type = models.ForeignKey(RoomType, null=True, blank=True, on_delete=models.SET_NULL)
    quantity = models.PositiveIntegerField(default=1)

    def __str__(self):
        return f"BookingItem #{self.id} (booking={self.booking_id}, place={self.place_id})"


class TourBooking(IdentityMixin, models.Model):
    PAYMENT_METHOD_CHOICES = [
        ("cash", "Cash on Arrival"),
        ("kbzpay", "KBZPay"),
    ]

    PAYMENT_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("failed", "Failed"),
    ]

    tour = models.ForeignKey(Tour, on_delete=models.CASCADE, related_name="bookings")
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)

    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=50)
    travelers = models.PositiveSmallIntegerField(default=1)

    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)

    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHOD_CHOICES,
        default="cash",
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS_CHOICES,
        default="pending",
    )
    payment_reference = models.CharField(max_length=100, blank=True, default="")
    payment_screenshot = models.ImageField(
        upload_to="tour_payments/",
        null=True,
        blank=True,
    )
    special_requests = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"TourBooking #{self.id} - {self.name} - {self.tour.title}"


class Car(models.Model):
    name = models.CharField(max_length=120)
    brand = models.CharField(max_length=120, blank=True)
    seats = models.PositiveIntegerField(default=4)
    transmission = models.CharField(max_length=40, default="Auto")
    fuel = models.CharField(max_length=40, default="Petrol")
    price_per_day_mmk = models.PositiveIntegerField(default=0)

    image = models.ImageField(upload_to="cars/", blank=True, null=True)

    def __str__(self):
        return f"{self.name} ({self.seats} seats)"


class CarBooking(IdentityMixin, models.Model):
    PAYMENT_METHOD_CHOICES = [
        ("cash", "Cash on Arrival"),
        ("kbzpay", "KBZPay"),
    ]

    PAYMENT_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("failed", "Failed"),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    car = models.ForeignKey(Car, on_delete=models.CASCADE, related_name="bookings")

    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=50)

    pickup_location = models.CharField(max_length=255, blank=True, default="")
    pickup_lat = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    pickup_lng = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    pickup_map_url = models.URLField(blank=True, default="")

    pickup_date = models.DateField()
    days = models.PositiveIntegerField(default=1)

    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHOD_CHOICES,
        default="cash",
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS_CHOICES,
        default="pending",
    )
    payment_reference = models.CharField(max_length=100, blank=True, default="")
    payment_screenshot = models.ImageField(
        upload_to="car_payments/",
        null=True,
        blank=True,
    )
    note = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user} booked {self.car} ({self.days} days)"