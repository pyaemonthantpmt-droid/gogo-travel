import React, { useEffect, useMemo, useState } from "react";
import "./PlanYourJourney.css";
import SelectablePlaceCard from "../components/SelectablePlaceCard";
import { useLocation, useNavigate } from "react-router-dom";
import kbzQR from "../assets/kbzpay-qr.jpg";
import fetchWithAuth from "../utils/fetchWithAuth";
import { useAuth } from "../auth/AuthProvider";

const API_BASE = "http://127.0.0.1:8000";
const formatMMK = (value) => new Intl.NumberFormat("en-US").format(Number(value || 0));

const PHONE_REGEX = /^09\d{7,9}$/;
const PASSPORT_REGEX = /^[A-Z0-9][A-Z0-9\-]{5,20}$/;
const NRC_NUMBER_REGEX = /^\d{6}$/;
const emptyRoomSelection = {};

const NRC_STATE_CODES = [
  "1", "2", "3", "4", "5", "6", "7",
  "8", "9", "10", "11", "12", "13", "14",
];

const NRC_TYPES = ["N", "E", "P", "F"];

const NRC_TOWNSHIPS = [
  "AhGaYa",
  "BaHaNa",
  "DaGaMa",
  "HaLaNa",
  "KaKaNa",
  "KaMaNa",
  "KhaAhZa",
  "LaKaNa",
  "LaMaTa",
  "MaBaNa",
  "MaGaDa",
  "MaKaNa",
  "MaLaNa",
  "NaKaTa",
  "PaBaTa",
  "PaZaTa",
  "SaKaNa",
  "TaKaNa",
  "ThaKaNa",
  "YaKaNa",
];

const PASSPORT_COUNTRIES = [
  { value: "MM", label: "Myanmar" },
  { value: "TH", label: "Thailand" },
  { value: "SG", label: "Singapore" },
  { value: "MY", label: "Malaysia" },
  { value: "CN", label: "China" },
  { value: "JP", label: "Japan" },
  { value: "KR", label: "South Korea" },
  { value: "IN", label: "India" },
  { value: "US", label: "United States" },
  { value: "GB", label: "United Kingdom" },
  { value: "AU", label: "Australia" },
  { value: "OTHER", label: "Other" },
];

const buildNRC = (form) => {
  const state = (form.nrc_state_code || "").trim();
  const township = (form.nrc_township_code || "").trim();
  const type = (form.nrc_citizen_type || "N").trim().toUpperCase();
  const number = (form.nrc_number || "").replace(/\D/g, "");
  if (!state || !township || !type || !number) return "";
  return `${state}/${township}(${type})${number}`;
};

const buildPassport = (form) => {
  const country = (form.passport_country || "").trim().toUpperCase();
  const number = (form.passport_number || "").trim().toUpperCase();
  if (!number) return "";
  return country ? `${country}-${number}` : number;
};

export default function PlanYourJourney({ cityKey = "yangon" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, ready } = useAuth();

  const [persons, setPersons] = useState(1);

  const todayISO = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(todayISO);
  const [endDate, setEndDate] = useState(todayISO);

  const [days, setDays] = useState(1);
  const [nights, setNights] = useState(0);

  const [iconic, setIconic] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [relaxation, setRelaxation] = useState([]);

  const [selectedIconic, setSelectedIconic] = useState([]);
  const [selectedRestaurants, setSelectedRestaurants] = useState([]);
  const [selectedRelaxationSelections, setSelectedRelaxationSelections] = useState({});

  const [iconicPage, setIconicPage] = useState(0);
  const [iconicNearPage, setIconicNearPage] = useState(0);
  const [restPage, setRestPage] = useState(0);
  const [relaxPage, setRelaxPage] = useState(0);

  const perPage = 3;

  const maxIconic = days * 4;
  const maxRestaurants = days * 2;
  const maxRelaxation = nights;

  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState("");
  const [createdBooking, setCreatedBooking] = useState(null);

  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    note: "",
    identity_type: "nrc",
    nrc_state_code: "",
    nrc_township_code: "",
    nrc_citizen_type: "N",
    nrc_number: "",
    passport_country: "MM",
    passport_number: "",
  });
  const [formErrors, setFormErrors] = useState({});

  const [showRelaxModal, setShowRelaxModal] = useState(false);
  const [relaxModalPlace, setRelaxModalPlace] = useState(null);
  const [tempRoomSelections, setTempRoomSelections] = useState(emptyRoomSelection);
  const [relaxError, setRelaxError] = useState("");

  const diffDaysInclusive = (startISO, endISO) => {
    const s = new Date(startISO);
    const e = new Date(endISO);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;

    s.setHours(0, 0, 0, 0);
    e.setHours(0, 0, 0, 0);

    const ms = e - s;
    const d = Math.floor(ms / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, d);
  };

  const onChangeStartDate = (val) => {
    setStartDate(val);
    if (new Date(endDate) < new Date(val)) setEndDate(val);
  };

  const onChangeEndDate = (val) => {
    if (new Date(val) < new Date(startDate)) setEndDate(startDate);
    else setEndDate(val);
  };

  useEffect(() => {
    const d = diffDaysInclusive(startDate, endDate);
    setDays(d);
  }, [startDate, endDate]);

  const nightOptions = [days];
  const safeNights = useMemo(() => days, [days]);

  useEffect(() => {
    setNights(days);
  }, [days]);

  const [nearbyBase, setNearbyBase] = useState(null);
  const NEARBY_RADIUS_KM = 1;

  const getLatLng = (p) => {
    if (!p) return null;
    const lat = Number(p.lat ?? p.latitude);
    const lng = Number(p.lng ?? p.longitude ?? p.lon);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
    return { lat, lng };
  };

  const haversineKm = (a, b) => {
    const R = 6371;
    const toRad = (x) => (x * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sa = Math.sin(dLat / 2) ** 2;
    const sb = Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(sa + sb), Math.sqrt(1 - sa - sb));
    return R * c;
  };

  const filterNearby = (items) => {
    const baseLL = getLatLng(nearbyBase);
    if (!nearbyBase || !baseLL) return items;

    return items.filter((p) => {
      const ll = getLatLng(p);
      if (!ll) return false;
      return haversineKm(baseLL, ll) <= NEARBY_RADIUS_KM;
    });
  };

  const visibleRestaurants = useMemo(() => {
    if (!nearbyBase) return restaurants;
    return filterNearby(restaurants);
  }, [restaurants, nearbyBase]);

  const visibleRelaxation = useMemo(() => {
    if (!nearbyBase) return relaxation;
    return filterNearby(relaxation);
  }, [relaxation, nearbyBase]);

  const nearbyIconic = useMemo(() => {
    if (!nearbyBase) return [];
    return filterNearby(iconic).filter((p) => p.id !== nearbyBase.id);
  }, [iconic, nearbyBase]);

  const clearNearby = () => {
    setNearbyBase(null);
    setIconicNearPage(0);
    setRestPage(0);
    setRelaxPage(0);
  };

  useEffect(() => {
    const fetchPlaces = async (category, setter) => {
      try {
        const res = await fetch(`${API_BASE}/api/places/?city=${cityKey}&category=${category}`);
        const data = await res.json().catch(() => []);
        setter(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error(`Failed to load ${category} for ${cityKey}`, err);
        setter([]);
      }
    };

    fetchPlaces("iconic", setIconic);
    fetchPlaces("restaurant", setRestaurants);
    fetchPlaces("relaxation", setRelaxation);
  }, [cityKey]);

  useEffect(() => {
    setSelectedIconic([]);
    setSelectedRestaurants([]);
    setSelectedRelaxationSelections({});
    setNearbyBase(null);
    setIconicPage(0);
    setIconicNearPage(0);
    setRestPage(0);
    setRelaxPage(0);
    setCreatedBooking(null);
    setForm({
      name: "",
      email: "",
      phone: "",
      note: "",
      identity_type: "nrc",
      nrc_state_code: "",
      nrc_township_code: "",
      nrc_citizen_type: "N",
      nrc_number: "",
      passport_country: "MM",
      passport_number: "",
    });
    setFormErrors({});
    setPaymentMethod("cash");
    setPaymentReference("");
    setPaymentScreenshot(null);
    setShowModal(false);
    setSubmitMsg("");
  }, [cityKey]);

  const selectedRelaxationHotelIds = useMemo(
    () => Object.keys(selectedRelaxationSelections).map((id) => Number(id)),
    [selectedRelaxationSelections]
  );

  useEffect(() => {
    if (selectedRelaxationHotelIds.length > maxRelaxation) {
      const allowedIds = selectedRelaxationHotelIds.slice(0, maxRelaxation);
      setSelectedRelaxationSelections((prev) => {
        const next = {};
        allowedIds.forEach((id) => {
          if (prev[id]) next[id] = prev[id];
        });
        return next;
      });
    }
  }, [maxRelaxation, selectedRelaxationHotelIds]);

  const toggleWithLimit = (id, selected, setSelectedFn, limit) => {
    const has = selected.includes(id);
    if (has) return setSelectedFn(selected.filter((x) => x !== id));
    if (selected.length >= limit) return;
    setSelectedFn([...selected, id]);
  };

  const getRoomAvailability = (room) => Number(room?.quantity || 0);

  const calcRoomLineCapacity = (room, qty) => {
    const inventoryType = room.inventory_type || "rooms";
    const capacity = Number(room.capacity || 1);
    return inventoryType === "beds" ? qty : qty * capacity;
  };

  const calcRoomLinePrice = (room, qty) => Number(room.price_mmk || 0) * qty;

  const calcHotelSelectionSummary = (hotel, roomSelectionMap) => {
    const roomTypes = Array.isArray(hotel?.room_types) ? hotel.room_types : [];
    let totalCapacity = 0;
    let totalPrice = 0;
    const selectedRooms = [];

    roomTypes.forEach((room) => {
      const qty = Number(roomSelectionMap?.[room.id] || 0);
      if (qty <= 0) return;

      const capacity = calcRoomLineCapacity(room, qty);
      const price = calcRoomLinePrice(room, qty);

      totalCapacity += capacity;
      totalPrice += price;

      selectedRooms.push({
        room_type_id: room.id,
        name: room.name,
        quantity: qty,
        inventory_type: room.inventory_type || "rooms",
        capacity_per_unit: Number(room.capacity || 1),
        total_capacity: capacity,
        price_mmk: Number(room.price_mmk || 0),
        total_price_mmk: price,
      });
    });

    return {
      totalCapacity,
      totalPrice,
      selectedRooms,
    };
  };

  const removeRelaxationSelection = (hotelId) => {
    setSelectedRelaxationSelections((prev) => {
      const next = { ...prev };
      delete next[hotelId];
      return next;
    });
  };

  const openRelaxationDetail = (place) => {
    const existing = selectedRelaxationSelections[place.id];
    const initialSelections = existing?.rooms ? { ...existing.rooms } : {};
    setRelaxModalPlace(place);
    setTempRoomSelections(initialSelections);
    setRelaxError("");
    setShowRelaxModal(true);
  };

  const updateTempRoomQty = (room, delta) => {
    setTempRoomSelections((prev) => {
      const current = Number(prev[room.id] || 0);
      const maxQty = getRoomAvailability(room);
      const nextQty = Math.max(0, Math.min(maxQty, current + delta));
      const next = { ...prev };

      if (nextQty <= 0) {
        delete next[room.id];
      } else {
        next[room.id] = nextQty;
      }
      return next;
    });
  };

  const confirmRelaxationSelection = () => {
    if (!relaxModalPlace) return;

    const hotelId = relaxModalPlace.id;
    const hasExisting = Boolean(selectedRelaxationSelections[hotelId]);

    const { totalCapacity, selectedRooms } = calcHotelSelectionSummary(
      relaxModalPlace,
      tempRoomSelections
    );

    if (selectedRooms.length === 0) {
      setRelaxError("Choose at least one room.");
      return;
    }

    if (totalCapacity < persons) {
      setRelaxError(`Selected capacity is only ${totalCapacity}. You need space for ${persons} people.`);
      return;
    }

    if (!hasExisting && selectedRelaxationHotelIds.length >= maxRelaxation) {
      setRelaxError(`You can select up to ${maxRelaxation} relaxation stay(s).`);
      return;
    }

    setSelectedRelaxationSelections((prev) => ({
      ...prev,
      [hotelId]: {
        hotel: relaxModalPlace,
        rooms: { ...tempRoomSelections },
      },
    }));

    setShowRelaxModal(false);
    setRelaxModalPlace(null);
    setTempRoomSelections(emptyRoomSelection);
    setRelaxError("");
  };

  const slicePage = (items, page) => {
    const start = page * perPage;
    return items.slice(start, start + perPage);
  };

  const pageCount = (items) => Math.max(1, Math.ceil(items.length / perPage));

  const previewTotal = useMemo(() => {
    const iconicCost = selectedIconic.length * 10000 * persons;
    const restaurantCost = selectedRestaurants.length * 3000;

    const relaxationCost = Object.values(selectedRelaxationSelections).reduce((sum, entry) => {
      const hotel = entry.hotel;
      const roomSummary = calcHotelSelectionSummary(hotel, entry.rooms);
      return sum + roomSummary.totalPrice;
    }, 0);

    const transportPerDay = persons <= 3 ? 100000 : persons <= 7 ? 200000 : 280000;
    const transportCost = transportPerDay * days;

    return iconicCost + restaurantCost + relaxationCost + transportCost;
  }, [selectedIconic, selectedRestaurants, selectedRelaxationSelections, persons, days]);

  const totalSelectedCount =
    selectedIconic.length + selectedRestaurants.length + selectedRelaxationHotelIds.length;

  const selectedIconicPlaces = useMemo(
    () => iconic.filter((p) => selectedIconic.includes(p.id)),
    [iconic, selectedIconic]
  );

  const selectedRestaurantPlaces = useMemo(
    () => restaurants.filter((p) => selectedRestaurants.includes(p.id)),
    [restaurants, selectedRestaurants]
  );

  const selectedRelaxPlaces = useMemo(
    () =>
      selectedRelaxationHotelIds
        .map((hotelId) => selectedRelaxationSelections[hotelId]?.hotel)
        .filter(Boolean),
    [selectedRelaxationHotelIds, selectedRelaxationSelections]
  );

  useEffect(() => {
    const shouldOpen = localStorage.getItem("openBookingAfterLogin") === "1";
    if (shouldOpen && user) {
      localStorage.removeItem("openBookingAfterLogin");
      setSubmitMsg("");
      setShowModal(true);
    }
  }, [user]);

  const summary = useMemo(() => {
    const lines = [];
    lines.push(`Dates: ${startDate} → ${endDate}`);
    lines.push(
      `For a ${days}-day trip, you can choose up to ${maxIconic} iconic spot${
        maxIconic > 1 ? "s" : ""
      } and enjoy meals at ${maxRestaurants} restaurant${maxRestaurants > 1 ? "s" : ""}.`
    );

    if (maxRelaxation <= 0) {
      lines.push("This plan does not include relaxation (overnight) activities.");
    } else {
      lines.push(
        `This plan includes ${maxRelaxation} night${
          maxRelaxation > 1 ? "s" : ""
        } of relaxation/overnight stay.`
      );
    }

    lines.push("Food fees are not included in this plan.");

    lines.push(
      `Recommended: private transport + driver for ${persons} person${persons > 1 ? "s" : ""}.`
    );

    lines.push(
      `Selected: ${selectedIconic.length}/${maxIconic} iconic, ${selectedRestaurants.length}/${maxRestaurants} restaurants, ${selectedRelaxationHotelIds.length}/${maxRelaxation} relaxation.`
    );

    return { title: "Description", text: lines.join("\n\n") };
  }, [
    persons,
    days,
    startDate,
    endDate,
    maxIconic,
    maxRestaurants,
    maxRelaxation,
    selectedIconic.length,
    selectedRestaurants.length,
    selectedRelaxationHotelIds.length,
  ]);

  const validateBookingForm = () => {
    const nextErrors = {};

    if (!PHONE_REGEX.test(form.phone || "")) {
      nextErrors.phone = "Phone must be in valid 09 format.";
    }

    if (form.identity_type === "passport") {
      if (!PASSPORT_REGEX.test((form.passport_number || "").trim().toUpperCase())) {
        nextErrors.identity = "Passport must look like A1234567.";
      }
    } else {
      const finalNRC = buildNRC(form);
      if (!finalNRC || !NRC_NUMBER_REGEX.test(form.nrc_number || "")) {
        nextErrors.identity = "NRC must be like 12/LaKaNa(N)123456.";
      }
    }

    if (paymentMethod === "kbzpay" && !paymentReference.trim()) {
      nextErrors.payment_reference = "KBZPay reference is required.";
    }

    if (paymentMethod === "kbzpay" && !paymentScreenshot) {
      nextErrors.payment_screenshot = "KBZPay screenshot is required.";
    }

    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submitBooking = async () => {
    setSubmitting(true);
    setSubmitMsg("");

    try {
      if (!user) {
        setSubmitMsg("❌ Please login first.");
        setSubmitting(false);
        return;
      }

      if (!validateBookingForm()) {
        setSubmitting(false);
        return;
      }

      const relaxationItems = Object.values(selectedRelaxationSelections).flatMap((entry) => {
        const hotel = entry.hotel;
        const summaryData = calcHotelSelectionSummary(hotel, entry.rooms);

        return summaryData.selectedRooms.map((room) => ({
          place_id: hotel.id,
          room_type_id: room.room_type_id,
          quantity: room.quantity,
        }));
      });

      const items = [
        ...selectedIconic.map((id) => ({ place_id: id, quantity: 1 })),
        ...selectedRestaurants.map((id) => ({ place_id: id, quantity: 1 })),
        ...relaxationItems,
      ];

      const formData = new FormData();
      formData.append("persons", persons);
      formData.append("start_date", startDate);
      formData.append("end_date", endDate);
      formData.append("name", form.name);
      formData.append("email", form.email);
      formData.append("phone", form.phone);
      formData.append("identity_type", form.identity_type);

      if (form.identity_type === "passport") {
        formData.append("passport_country", form.passport_country || "");
        formData.append("passport_number", (form.passport_number || "").trim().toUpperCase());
        formData.append("nrc_state_code", "");
        formData.append("nrc_township_code", "");
        formData.append("nrc_citizen_type", "");
        formData.append("nrc_number", "");
      } else {
        formData.append("nrc_state_code", form.nrc_state_code || "");
        formData.append("nrc_township_code", form.nrc_township_code || "");
        formData.append("nrc_citizen_type", form.nrc_citizen_type || "");
        formData.append("nrc_number", form.nrc_number || "");
        formData.append("passport_country", "");
        formData.append("passport_number", "");
      }

      formData.append("note", form.note || "");
      formData.append("payment_method", paymentMethod);
      formData.append("payment_reference", paymentReference || "");
      formData.append("items", JSON.stringify(items));

      if (paymentMethod === "kbzpay" && paymentScreenshot) {
        formData.append("payment_screenshot", paymentScreenshot);
      }

      const res = await fetchWithAuth("/api/bookings/", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg =
          data?.detail ||
          (typeof data === "string" ? data : null) ||
          (data && Object.keys(data).length ? JSON.stringify(data) : null) ||
          `Booking failed (HTTP ${res.status})`;
        throw new Error(msg);
      }

      setCreatedBooking(data);

      if (paymentMethod === "cash") {
        setSubmitMsg("✅ Booked successfully! You can download your voucher now.");
      } else {
        setSubmitMsg("✅ Booked successfully! Waiting for admin payment confirmation.");
      }

      setSubmitting(false);
    } catch (e) {
      setSubmitMsg(`❌ ${e.message}`);
      setSubmitting(false);
    }
  };

  const refreshCreatedBooking = async () => {
    try {
      if (!createdBooking?.id) return null;

      const res = await fetchWithAuth(`/api/bookings/${createdBooking.id}/`, {
        method: "GET",
      });

      if (!res.ok) return null;

      const data = await res.json();
      setCreatedBooking(data);
      return data;
    } catch (err) {
      return null;
    }
  };

  const downloadVoucher = async () => {
    try {
      if (!createdBooking?.id) return;

      const latestBooking = await refreshCreatedBooking();
      const bookingToUse = latestBooking || createdBooking;

      const res = await fetchWithAuth(`/api/bookings/${bookingToUse.id}/voucher/`, {
        method: "GET",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));

        if (
          bookingToUse.payment_method === "kbzpay" &&
          bookingToUse.payment_status === "paid"
        ) {
          setSubmitMsg("✅ Admin has confirmed your payment.");
        } else if (
          bookingToUse.payment_method === "kbzpay" &&
          bookingToUse.payment_status === "failed"
        ) {
          setSubmitMsg("❌ Admin marked your KBZPay payment as failed.");
        } else if (bookingToUse.payment_method === "kbzpay") {
          setSubmitMsg("⏳ Booking is created. Waiting for admin to confirm KBZPay payment.");
        } else {
          setSubmitMsg(`❌ ${data?.detail || "Failed to download voucher."}`);
        }

        return;
      }

      if (
        bookingToUse.payment_method === "kbzpay" &&
        bookingToUse.payment_status === "paid"
      ) {
        setSubmitMsg("✅ Admin confirmed your KBZPay payment.");
      } else if (
        bookingToUse.payment_method === "kbzpay" &&
        bookingToUse.payment_status === "failed"
      ) {
        setSubmitMsg("❌ Admin marked your KBZPay payment as failed.");
      } else if (bookingToUse.payment_method === "cash") {
        setSubmitMsg("✅ Cash on Arrival voucher downloaded.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${bookingToUse.booking_code || "booking"}_voucher.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
    }
  };

  const Carousel = ({
    title,
    items,
    selected,
    setSelectedFn,
    limit,
    page,
    setPage,
    disabled,
    onPickNearby,
    nearbyId,
    isRelaxation = false,
  }) => {
    const totalPages = pageCount(items);
    const safePageLocal = Math.min(page, totalPages - 1);
    const view = slicePage(items, safePageLocal);

    const goPrev = () => setPage((p) => (p <= 0 ? totalPages - 1 : p - 1));
    const goNext = () => setPage((p) => (p >= totalPages - 1 ? 0 : p + 1));

    return (
      <div className="pyj-section">
        <div className="pyj-sectionHead">
          <div className="pyj-sectionTitle">{title}</div>
          <div className="pyj-sectionMeta">
            {disabled ? "Not available (0 nights)" : `Selected ${selected.length}/${limit}`}
          </div>
        </div>

        <div className={`pyj-carousel ${disabled ? "isDisabled" : ""}`}>
          <div className="pyj-row">
            {view.map((p) => {
              const isSel = selected.includes(p.id);
              return (
                <SelectablePlaceCard
                  key={p.id}
                  place={p}
                  selected={isSel}
                  variant={isRelaxation ? "relaxation" : "default"}
                  primaryLabel={isRelaxation ? "Details" : "Click"}
                  selectedLabel={isRelaxation ? "Edit" : "Selected"}
                  onToggle={() => {
                    if (disabled) return;

                    if (isRelaxation) {
                      openRelaxationDetail(p);
                      return;
                    }

                    toggleWithLimit(p.id, selected, setSelectedFn, limit);
                  }}
                  onCancel={() => {
                    if (disabled) return;

                    if (isRelaxation) {
                      removeRelaxationSelection(p.id);
                      return;
                    }

                    setSelectedFn(selected.filter((x) => x !== p.id));
                  }}
                  onNearby={onPickNearby ? () => onPickNearby(p) : undefined}
                  nearbyActive={nearbyId === p.id}
                />
              );
            })}
          </div>

          <div className="pyj-arrows">
            <button type="button" className="pyj-arrowBtn" onClick={goPrev} aria-label="Prev">
              ◀
            </button>
            <button type="button" className="pyj-arrowBtn" onClick={goNext} aria-label="Next">
              ▶
            </button>
          </div>
        </div>
      </div>
    );
  };

  const relaxRoomTypes = Array.isArray(relaxModalPlace?.room_types) ? relaxModalPlace.room_types : [];
  const relaxLiveSummary = relaxModalPlace
    ? calcHotelSelectionSummary(relaxModalPlace, tempRoomSelections)
    : { totalCapacity: 0, totalPrice: 0, selectedRooms: [] };

  const identityPreview =
    form.identity_type === "passport"
      ? buildPassport(form) || "MM-A1234567"
      : buildNRC(form) || "12/LaKaNa(N)123456";

  return (
    <div className="pyj-wrap">
      <h2 className="pyj-pageTitle">Plan Your Journey</h2>

      <div className="pyj-grid">
        <div className="pyj-card">
          <div className="pyj-cardTitle">Trip Details</div>

          <div className="pyj-field">
            <label className="pyj-label">Person</label>
            <select
              className="pyj-select"
              value={persons}
              onChange={(e) => setPersons(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n} Person{n > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="pyj-field">
            <label className="pyj-label">Start Date</label>
            <input
              className="pyj-input"
              type="date"
              value={startDate}
              min={todayISO}
              onChange={(e) => onChangeStartDate(e.target.value)}
            />
          </div>

          <div className="pyj-field">
            <label className="pyj-label">End Date</label>
            <input
              className="pyj-input"
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => onChangeEndDate(e.target.value)}
            />
          </div>

          <div className="pyj-field">
            <label className="pyj-label">Days (auto)</label>
            <input className="pyj-input" value={`${days} Day${days > 1 ? "s" : ""}`} readOnly />
          </div>

          <div className="pyj-field">
            <label className="pyj-label">Nights</label>
            <select
              className="pyj-select"
              value={safeNights}
              onChange={(e) => setNights(Number(e.target.value))}
            >
              {nightOptions.map((n) => (
                <option key={n} value={n}>
                  {n} Night{n !== 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pyj-card pyj-descCard">
          <div className="pyj-cardTitle">{summary.title}</div>
          <div className="pyj-descBox">
            {summary.text.split("\n\n").map((p, idx) => (
              <p key={idx} className="pyj-descP">
                {p}
              </p>
            ))}
          </div>
        </div>
      </div>

      <div className="pyj-below">
        {nearbyBase && (
          <div style={{ margin: "12px 0", display: "flex", gap: 10, alignItems: "center" }}>
            <button type="button" className="pyj-btn pyj-btnGhost" onClick={clearNearby}>
              Clear nearby
            </button>
          </div>
        )}

        <Carousel
          title="Iconic Spots"
          items={iconic}
          selected={selectedIconic}
          setSelectedFn={setSelectedIconic}
          limit={maxIconic}
          page={iconicPage}
          setPage={setIconicPage}
          disabled={false}
          onPickNearby={(place) => {
            setNearbyBase(place);
            setIconicNearPage(0);
            setRestPage(0);
            setRelaxPage(0);
          }}
          nearbyId={nearbyBase?.id ?? null}
        />

        {nearbyBase && (
          <Carousel
            title={`Iconic Spots (near ${nearbyBase.title})`}
            items={nearbyIconic}
            selected={selectedIconic}
            setSelectedFn={setSelectedIconic}
            limit={maxIconic}
            page={iconicNearPage}
            setPage={setIconicNearPage}
            disabled={false}
          />
        )}

        <Carousel
          title={nearbyBase ? `Restaurants (near ${nearbyBase.title})` : "Restaurants"}
          items={visibleRestaurants}
          selected={selectedRestaurants}
          setSelectedFn={setSelectedRestaurants}
          limit={maxRestaurants}
          page={restPage}
          setPage={setRestPage}
          disabled={false}
        />

        <Carousel
          title={nearbyBase ? `Relaxation (near ${nearbyBase.title})` : "Relaxation"}
          items={visibleRelaxation}
          selected={selectedRelaxationHotelIds}
          setSelectedFn={() => {}}
          limit={maxRelaxation}
          page={relaxPage}
          setPage={setRelaxPage}
          disabled={maxRelaxation <= 0}
          isRelaxation={true}
        />
      </div>

      <div className="pyj-bookCard">
        <div className="pyj-bookLeft">
          <div className="pyj-bookTitle">Selected Items & Price</div>

          <div className="pyj-bookCounts">
            <span>
              Iconic: <b>{selectedIconic.length}</b>
            </span>
            <span>
              Restaurants: <b>{selectedRestaurants.length}</b>
            </span>
            <span>
              Relaxation: <b>{selectedRelaxationHotelIds.length}</b>
            </span>
          </div>

          <div className="pyj-bookLists">
            <div className="pyj-miniList">
              <div className="pyj-miniHead">Iconic</div>
              {selectedIconicPlaces.length === 0 ? (
                <div className="pyj-miniEmpty">None</div>
              ) : (
                <ul>
                  {selectedIconicPlaces.map((p) => (
                    <li key={p.id}>{p.title}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pyj-miniList">
              <div className="pyj-miniHead">Restaurants</div>
              {selectedRestaurantPlaces.length === 0 ? (
                <div className="pyj-miniEmpty">None</div>
              ) : (
                <ul>
                  {selectedRestaurantPlaces.map((p) => (
                    <li key={p.id}>{p.title}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pyj-miniList">
              <div className="pyj-miniHead">Relaxation</div>
              {selectedRelaxPlaces.length === 0 ? (
                <div className="pyj-miniEmpty">None</div>
              ) : (
                <ul className="pyj-relaxSelectedList">
                  {selectedRelaxPlaces.map((hotel) => {
                    const entry = selectedRelaxationSelections[hotel.id];
                    const summaryData = calcHotelSelectionSummary(hotel, entry?.rooms || {});
                    return (
                      <li key={hotel.id} className="pyj-relaxSelectedItem">
                        <div className="pyj-relaxSelectedHotel">{hotel.title}</div>
                        {summaryData.selectedRooms.map((room) => (
                          <div key={room.room_type_id} className="pyj-selectedSub">
                            {room.name} × {room.quantity} — {formatMMK(room.total_price_mmk)} MMK
                          </div>
                        ))}
                        <div className="pyj-selectedMeta">
                          Capacity: {summaryData.totalCapacity} guests • Total:{" "}
                          {formatMMK(summaryData.totalPrice)} MMK / night
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="pyj-bookRight">
          <div className="pyj-totalPrice">
            Total: <b>{previewTotal.toLocaleString()} MMK</b>
          </div>

          <button
            type="button"
            className="pyj-bookBtn"
            disabled={totalSelectedCount === 0}
            onClick={(e) => {
              e.preventDefault();

              if (!user) {
                localStorage.setItem("redirectAfterLogin", location.pathname);
                localStorage.setItem("openBookingAfterLogin", "1");
                navigate("/login", { state: { from: location.pathname } });
                return;
              }

              setSubmitMsg("");
              setShowModal(true);
            }}
          >
            Book Now
          </button>
        </div>
      </div>

      {showRelaxModal && relaxModalPlace && (
        <div className="pyj-modalOverlay" onClick={() => setShowRelaxModal(false)}>
          <div
            className="pyj-modal pyj-relaxModal pyj-roomSelectorModal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pyj-modalHead">
              <div className="pyj-modalTitle">{relaxModalPlace.title}</div>
              <button type="button" className="pyj-modalClose" onClick={() => setShowRelaxModal(false)}>
                ×
              </button>
            </div>

            <div className="pyj-modalBody">
              <p className="pyj-relaxDesc">
                {relaxModalPlace.description || "No description available yet."}
              </p>

              <div className="pyj-relaxTopMeta">
                <span>
                  Rating:{" "}
                  <b>
                    {Number(relaxModalPlace.rating || 0) > 0
                      ? Number(relaxModalPlace.rating).toFixed(1)
                      : "New"}
                  </b>
                </span>
                {relaxModalPlace.phone ? (
                  <span>
                    Phone: <b>{relaxModalPlace.phone}</b>
                  </span>
                ) : null}
                <span>
                  Group size: <b>{persons}</b>
                </span>
              </div>

              <div className="pyj-roomGridHead">
                <div>Room Type</div>
                <div>Capacity</div>
                <div>Price</div>
                <div>Select</div>
              </div>

              <div className="pyj-roomGridBody">
                {relaxRoomTypes.length === 0 ? (
                  <div className="pyj-msg">No room types added yet.</div>
                ) : (
                  relaxRoomTypes.map((room) => {
                    const qty = Number(tempRoomSelections[room.id] || 0);
                    const maxQty = getRoomAvailability(room);
                    const unitLabel =
                      (room.inventory_type || "rooms") === "beds" ? "bed" : "room";

                    return (
                      <div className="pyj-roomGridRow" key={room.id}>
                        <div className="pyj-roomGridType">
                          <div className="pyj-roomName">{room.name}</div>
                          <div className="pyj-roomMeta">
                            {maxQty} {unitLabel}
                            {maxQty !== 1 ? "s" : ""} available
                          </div>
                        </div>

                        <div className="pyj-roomGridCell">
                          {Number(room.capacity || 1)} guest
                          {Number(room.capacity || 1) > 1 ? "s" : ""}
                        </div>

                        <div className="pyj-roomGridCell pyj-roomPrice">
                          {formatMMK(room.price_mmk)} MMK
                        </div>

                        <div className="pyj-roomQtyBox">
                          <button
                            type="button"
                            className="pyj-qtyBtn"
                            onClick={() => updateTempRoomQty(room, -1)}
                            disabled={qty <= 0}
                          >
                            −
                          </button>
                          <span className="pyj-qtyValue">{qty}</span>
                          <button
                            type="button"
                            className="pyj-qtyBtn"
                            onClick={() => updateTempRoomQty(room, 1)}
                            disabled={qty >= maxQty}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pyj-roomSummary">
                <div className="pyj-roomSummaryLine">
                  <span>Total capacity:</span>
                  <b>{relaxLiveSummary.totalCapacity} guests</b>
                </div>
                <div className="pyj-roomSummaryLine">
                  <span>Total price:</span>
                  <b>{formatMMK(relaxLiveSummary.totalPrice)} MMK / night</b>
                </div>
                {relaxLiveSummary.totalCapacity < persons && (
                  <div className="pyj-roomWarn">
                    Selected capacity is not enough for {persons} people.
                  </div>
                )}
                {relaxError && <div className="pyj-roomWarn">{relaxError}</div>}
              </div>
            </div>

            <div className="pyj-modalBtns">
              <button
                type="button"
                className="pyj-btnGhost"
                onClick={() => setShowRelaxModal(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="pyj-btn"
                onClick={confirmRelaxationSelection}
                disabled={relaxRoomTypes.length === 0 || maxRelaxation <= 0}
              >
                Save selection
              </button>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="pyj-modalOverlay" onClick={() => setShowModal(false)}>
          <div className="pyj-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pyj-modalHead">
              <div className="pyj-modalTitle">Booking Form</div>
              <button type="button" className="pyj-modalClose" onClick={() => setShowModal(false)}>
                ×
              </button>
            </div>

            <div className="pyj-modalBody">
              <div className="pyj-modalMeta">
                <div>
                  Persons: <b>{persons}</b>
                </div>
                <div>
                  Dates: <b>{startDate}</b> → <b>{endDate}</b>
                </div>
                <div>
                  Days: <b>{days}</b>, Nights: <b>{safeNights}</b>
                </div>
              </div>

              <div className="pyj-modalTotal">
                Total: <b>{previewTotal.toLocaleString()} MMK</b>
              </div>

              <input
                className="pyj-input"
                placeholder="Name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              />

              <input
                className="pyj-input"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              />

              <input
                className="pyj-input"
                placeholder="Phone (09xxxxxxxxx)"
                value={form.phone}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, "").slice(0, 11);
                  setForm((p) => ({ ...p, phone: cleaned }));
                  setFormErrors((prev) => ({ ...prev, phone: "" }));
                }}
              />
              {formErrors.phone && <div className="pyj-error">{formErrors.phone}</div>}

              <div className="pyj-idWrap">
                <div className="pyj-nrcLabel">Identity Type</div>
                <div className="pyj-payOptions">
                  <button
                    type="button"
                    className={`pyj-payOption ${form.identity_type === "nrc" ? "active" : ""}`}
                    onClick={() => {
                      setForm((p) => ({ ...p, identity_type: "nrc" }));
                      setFormErrors((prev) => ({ ...prev, identity: "" }));
                    }}
                  >
                    NRC
                  </button>

                  <button
                    type="button"
                    className={`pyj-payOption ${form.identity_type === "passport" ? "active" : ""}`}
                    onClick={() => {
                      setForm((p) => ({ ...p, identity_type: "passport" }));
                      setFormErrors((prev) => ({ ...prev, identity: "" }));
                    }}
                  >
                    Passport
                  </button>
                </div>
              </div>

              {form.identity_type === "nrc" ? (
                <div className="pyj-nrcWrap">
                  <div className="pyj-nrcLabel">NRC</div>

                  <div className="pyj-nrcRow">
                    <select
                      className="pyj-input"
                      value={form.nrc_state_code}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, nrc_state_code: e.target.value }));
                        setFormErrors((prev) => ({ ...prev, identity: "" }));
                      }}
                    >
                      <option value="">State</option>
                      {NRC_STATE_CODES.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>

                    <div className="pyj-nrcSlash">/</div>

                    <select
                      className="pyj-input"
                      value={form.nrc_township_code}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, nrc_township_code: e.target.value }));
                        setFormErrors((prev) => ({ ...prev, identity: "" }));
                      }}
                    >
                      <option value="">Township</option>
                      {NRC_TOWNSHIPS.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>

                    <select
                      className="pyj-input"
                      value={form.nrc_citizen_type}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, nrc_citizen_type: e.target.value }));
                        setFormErrors((prev) => ({ ...prev, identity: "" }));
                      }}
                    >
                      {NRC_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>

                    <input
                      className="pyj-input"
                      placeholder="123456"
                      maxLength={6}
                      value={form.nrc_number}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/\D/g, "").slice(0, 6);
                        setForm((p) => ({ ...p, nrc_number: cleaned }));
                        setFormErrors((prev) => ({ ...prev, identity: "" }));
                      }}
                    />
                  </div>

                  <div className="pyj-nrcPreview">
                    NRC Preview: {identityPreview}
                  </div>
                </div>
              ) : (
                <div className="pyj-nrcWrap">
                  <div className="pyj-nrcLabel">Passport</div>

                  <div className="pyj-passportRow">
                    <select
                      className="pyj-input"
                      value={form.passport_country}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, passport_country: e.target.value }));
                        setFormErrors((prev) => ({ ...prev, identity: "" }));
                      }}
                    >
                      {PASSPORT_COUNTRIES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>

                    <input
                      className="pyj-input"
                      placeholder="A1234567"
                      value={form.passport_number}
                      onChange={(e) => {
                        const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
                        setForm((p) => ({ ...p, passport_number: cleaned }));
                        setFormErrors((prev) => ({ ...prev, identity: "" }));
                      }}
                    />
                  </div>

                  <div className="pyj-nrcPreview">
                    Passport Preview: {identityPreview}
                  </div>
                </div>
              )}

              {formErrors.identity && <div className="pyj-error">{formErrors.identity}</div>}

              <div className="pyj-payWrap">
                <label className="pyj-payLabel">Payment Method</label>

                <div className="pyj-payOptions">
                  <button
                    type="button"
                    className={`pyj-payOption ${paymentMethod === "cash" ? "active" : ""}`}
                    onClick={() => {
                      setPaymentMethod("cash");
                      setPaymentReference("");
                      setPaymentScreenshot(null);
                      setFormErrors((prev) => ({
                        ...prev,
                        payment_reference: "",
                        payment_screenshot: "",
                      }));
                    }}
                  >
                    Cash on Arrival
                  </button>

                  <button
                    type="button"
                    className={`pyj-payOption ${paymentMethod === "kbzpay" ? "active" : ""}`}
                    onClick={() => {
                      setPaymentMethod("kbzpay");
                    }}
                  >
                    KBZPay
                  </button>
                </div>

                {paymentMethod === "kbzpay" && (
                  <div className="pyj-kbzBox">
                    <div className="pyj-kbzTop">
                      <div>
                        <div className="pyj-kbzTitle">Pay with KBZPay</div>
                        <div className="pyj-kbzHint">
                          Scan the QR with KBZPay and pay the exact amount.
                        </div>
                      </div>

                      <div className="pyj-kbzAmount">{previewTotal.toLocaleString()} MMK</div>
                    </div>

                    <div className="pyj-kbzBody">
                      <div className="pyj-kbzQrWrap">
                        <img src={kbzQR} alt="KBZPay QR" className="pyj-kbzQr" />
                        <div className="pyj-kbzSmall">Merchant KBZPay QR</div>
                      </div>

                      <div className="pyj-kbzInfo">
                        <div className="pyj-kbzStep">
                          <span className="pyj-kbzStepNo">1</span>
                          <span>Open KBZPay and scan the QR.</span>
                        </div>
                        <div className="pyj-kbzStep">
                          <span className="pyj-kbzStepNo">2</span>
                          <span>Pay {previewTotal.toLocaleString()} MMK.</span>
                        </div>
                        <div className="pyj-kbzStep">
                          <span className="pyj-kbzStepNo">3</span>
                          <span>Enter your KBZPay reference below.</span>
                        </div>

                        <label className="pyj-kbzField">
                          KBZPay Reference / Transaction No.
                          <input
                            className="pyj-input"
                            type="text"
                            placeholder="Enter payment reference"
                            value={paymentReference}
                            onChange={(e) => {
                              setPaymentReference(e.target.value);
                              setFormErrors((prev) => ({ ...prev, payment_reference: "" }));
                            }}
                          />
                        </label>

                        {formErrors.payment_reference && (
                          <div className="pyj-error">{formErrors.payment_reference}</div>
                        )}

                        <label className="pyj-kbzField">
                          Upload Payment Screenshot
                          <input
                            className="pyj-input"
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setPaymentScreenshot(file);
                              setFormErrors((prev) => ({ ...prev, payment_screenshot: "" }));
                            }}
                          />
                        </label>

                        {paymentScreenshot && (
                          <div className="pyj-kbzSmall">
                            Selected file: {paymentScreenshot.name}
                          </div>
                        )}

                        {formErrors.payment_screenshot && (
                          <div className="pyj-error">{formErrors.payment_screenshot}</div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <textarea
                className="pyj-textarea"
                placeholder="Note"
                rows={4}
                value={form.note}
                onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
              />

              {selectedRelaxPlaces.length > 0 && (
                <div className="pyj-bookingSummaryBox">
                  <div className="pyj-bookingSummaryTitle">Relaxation selections</div>
                  {selectedRelaxPlaces.map((hotel) => {
                    const entry = selectedRelaxationSelections[hotel.id];
                    const summaryData = calcHotelSelectionSummary(hotel, entry?.rooms || {});
                    return (
                      <div key={hotel.id} className="pyj-bookingSummaryRow pyj-bookingSummaryHotel">
                        <div>
                          <div className="pyj-bookingHotelTitle">{hotel.title}</div>
                          {summaryData.selectedRooms.map((room) => (
                            <div key={room.room_type_id} className="pyj-selectedSub">
                              {room.name} × {room.quantity}
                            </div>
                          ))}
                        </div>
                        <div className="pyj-bookingHotelMeta">
  <div>{formatMMK(summaryData.totalPrice)} MMK / night</div>
</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {submitMsg && <div className="pyj-msg">{submitMsg}</div>}

              {createdBooking && (
                <div className="pyj-bookingSummaryBox">
                  <div className="pyj-bookingSummaryTitle">Booking Created</div>
                  <div className="pyj-selectedSub">Booking Code: {createdBooking.booking_code}</div>
                  <div className="pyj-selectedSub">
                    Booking Status: <b>Booked</b>
                  </div>

                  <div className="pyj-selectedSub">
                    Payment Status:{" "}
                    <b>
                      {createdBooking.payment_method === "cash"
                        ? "Cash on Arrival"
                        : createdBooking.payment_status === "paid"
                        ? "Admin Confirmed"
                        : createdBooking.payment_status === "failed"
                        ? "Payment Failed"
                        : "Waiting Admin Confirmation"}
                    </b>
                  </div>

                  <div className="pyj-selectedSub">
                    {createdBooking.payment_method === "cash"
                      ? "You can download your Cash on Arrival voucher now."
                      : createdBooking.payment_status === "paid"
                      ? "Admin confirmed your KBZPay payment. Voucher is ready."
                      : createdBooking.payment_status === "failed"
                      ? "Your KBZPay payment was marked as failed by admin. Please recheck your payment or contact support."
                      : "Booking is saved. Voucher will be ready after admin confirms payment."}
                  </div>

                  <div style={{ display: "flex", gap: "10px", marginTop: "12px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="pyj-btn"
                      onClick={downloadVoucher}
                    >
                      Download Voucher PDF
                    </button>

                    {createdBooking.payment_method === "kbzpay" && (
                      <button
                        type="button"
                        className="pyj-btnGhost"
                        onClick={refreshCreatedBooking}
                      >
                        Refresh Payment Status
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="pyj-modalBtns">
              <button
                type="button"
                className="pyj-btnGhost"
                onClick={() => setShowModal(false)}
                disabled={submitting}
              >
                {createdBooking ? "Close" : "Cancel"}
              </button>

              {!createdBooking ? (
                <button
                  type="button"
                  className="pyj-btn"
                  onClick={submitBooking}
                  disabled={
                    submitting ||
                    !form.name.trim() ||
                    !form.email.trim() ||
                    !form.phone.trim() ||
                    totalSelectedCount === 0 ||
                    (form.identity_type === "passport"
                      ? !form.passport_number.trim()
                      : !buildNRC(form)) ||
                    (paymentMethod === "kbzpay" &&
                      (!paymentReference.trim() || !paymentScreenshot))
                  }
                >
                  {submitting ? "Booking..." : "Confirm Booking"}
                </button>
              ) : (
                <button
                  type="button"
                  className="pyj-btn"
                  disabled
                >
                  Booked
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}