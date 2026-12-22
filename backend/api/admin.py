from django.contrib import admin
from django.contrib.auth.models import User, Group
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin, GroupAdmin as BaseGroupAdmin
from django.contrib.admin.sites import NotRegistered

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


class ReadOnlyAdminMixin:
    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class RoomTypeInline(admin.TabularInline):
    model = RoomType
    extra = 1


class BookingItemInline(admin.TabularInline):
    model = BookingItem
    extra = 0
    can_delete = False
    readonly_fields = ("place", "room_type", "quantity")

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Destination)
class DestinationAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "city_key", "area")
    search_fields = ("name", "city_key", "area")


@admin.register(Place)
class PlaceAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "title",
        "destination",
        "category",
        "price_mmk",
        "rating",
        "phone",
        "nights",
        "is_active",
    )
    list_filter = ("destination", "category", "is_active")
    search_fields = ("title", "description", "phone")
    inlines = [RoomTypeInline]


@admin.register(Tour)
class TourAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "title",
        "location",
        "duration",
        "price",
        "max_people",
        "rating",
        "featured",
    )
    search_fields = ("title", "location")
    list_filter = ("featured", "location", "duration")
    fields = (
        "location",
        "title",
        "rating",
        "reviews",
        "duration",
        "price",
        "max_people",
        "image",
        "discount",
        "featured",
        "places_to_visit",
        "services_included",
    )


@admin.register(Review)
class ReviewAdmin(ReadOnlyAdminMixin, admin.ModelAdmin):
    list_display = ("id", "place", "tour", "user", "rating", "created_at")
    list_filter = ("rating", "created_at")
    search_fields = ("user__username", "place__title", "tour__title")

    def has_change_permission(self, request, obj=None):
        return True

    def get_readonly_fields(self, request, obj=None):
        return [field.name for field in self.model._meta.fields]


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "booking_code",
        "name",
        "email",
        "phone",
        "destination",
        "persons",
        "days",
        "nights",
        "payment_method",
        "payment_status",
        "total_price_mmk",
        "created_at",
    )
    search_fields = (
        "booking_code",
        "name",
        "email",
        "phone",
        "payment_reference",
    )
    list_filter = (
        "destination",
        "payment_method",
        "payment_status",
        "created_at",
    )
    inlines = [BookingItemInline]
    actions = ["mark_as_paid"]

    @admin.action(description="Mark selected bookings as PAID")
    def mark_as_paid(self, request, queryset):
        queryset.update(payment_status="paid")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_readonly_fields(self, request, obj=None):
        all_fields = [field.name for field in self.model._meta.fields]
        editable_fields = {"payment_status"}
        return [f for f in all_fields if f not in editable_fields]


@admin.register(BookingItem)
class BookingItemAdmin(ReadOnlyAdminMixin, admin.ModelAdmin):
    list_display = ("id", "booking", "place", "room_type", "quantity")
    list_filter = ("booking", "place", "room_type")
    search_fields = ("booking__booking_code", "place__title")

    def has_change_permission(self, request, obj=None):
        return True

    def get_readonly_fields(self, request, obj=None):
        return [field.name for field in self.model._meta.fields]


@admin.register(TourBooking)
class TourBookingAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "tour",
        "name",
        "email",
        "phone",
        "travelers",
        "payment_method",
        "payment_status",
        "created_at",
    )
    search_fields = ("name", "email", "phone")
    list_filter = ("created_at", "tour", "payment_status")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_readonly_fields(self, request, obj=None):
        all_fields = [field.name for field in self.model._meta.fields]
        editable_fields = {"payment_status"}
        return [f for f in all_fields if f not in editable_fields]


@admin.register(Car)
class CarAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "seats", "transmission", "fuel", "price_per_day_mmk")
    search_fields = ("name", "brand")


@admin.register(CarBooking)
class CarBookingAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "car",
        "pickup_date",
        "days",
        "payment_method",
        "payment_status",
        "created_at",
    )
    search_fields = (
        "user__username",
        "name",
        "email",
        "phone",
        "car__name",
    )
    list_filter = ("pickup_date", "payment_status", "created_at")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def get_readonly_fields(self, request, obj=None):
        all_fields = [field.name for field in self.model._meta.fields]
        editable_fields = {"payment_status"}
        return [f for f in all_fields if f not in editable_fields]


try:
    admin.site.unregister(User)
except NotRegistered:
    pass

try:
    admin.site.unregister(Group)
except NotRegistered:
    pass


@admin.register(User)
class UserAdmin(ReadOnlyAdminMixin, BaseUserAdmin):
    def has_change_permission(self, request, obj=None):
        return True

    def get_readonly_fields(self, request, obj=None):
        readonly = [field.name for field in self.model._meta.fields]
        return readonly + ["groups", "user_permissions"]


@admin.register(Group)
class GroupAdmin(ReadOnlyAdminMixin, BaseGroupAdmin):
    def has_change_permission(self, request, obj=None):
        return True