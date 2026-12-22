import React, { useEffect, useMemo, useState } from "react";
import "./CarRental.css";
import fetchWithAuth from "../utils/fetchWithAuth";
import { useAuth } from "../auth/AuthProvider";
import { useNavigate } from "react-router-dom";
import kbzQR from "../assets/kbzpay-qr.jpg";
import { MapContainer, TileLayer, useMapEvents, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const API_BASE = "http://127.0.0.1:8000";

const PHONE_REGEX = /^09\d{7,9}$/;
const PASSPORT_REGEX = /^[A-Z0-9][A-Z0-9\-]{5,20}$/;
const NRC_NUMBER_REGEX = /^\d{6}$/;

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

const formatMMK = (value) => {
  const n = Number(value || 0);
  if (Number.isNaN(n)) return value;
  return new Intl.NumberFormat("en-US").format(n);
};

function toAbsUrl(url) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/")) return `${API_BASE}${url}`;
  return `${API_BASE}/${url}`;
}

function daysBetween(start, end) {
  if (!start || !end) return 0;
  const s = new Date(start);
  const e = new Date(end);
  const ms = e - s;
  const d = Math.ceil(ms / (1000 * 60 * 60 * 24));
  return Number.isFinite(d) ? Math.max(d, 0) : 0;
}

function buildNRC(data) {
  const state = (data.nrc_state_code || "").trim();
  const township = (data.nrc_township_code || "").trim();
  const type = (data.nrc_citizen_type || "N").trim().toUpperCase();
  const number = String(data.nrc_number || "").replace(/\D/g, "");
  if (!state || !township || !type || !number) return "";
  return `${state}/${township}(${type})${number}`;
}

function buildPassport(data) {
  const country = (data.passport_country || "").trim().toUpperCase();
  const number = (data.passport_number || "").trim().toUpperCase();
  if (!number) return "";
  return country ? `${country}-${number}` : number;
}

function buildGoogleMapUrl(lat, lng, query) {
  if (lat && lng) {
    return `https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}`;
  }
  if (query) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }
  return "";
}

const defaultMarkerIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function LocationPicker({ selectedPosition, onSelect }) {
  function MapClickHandler() {
    useMapEvents({
      click(e) {
        const { lat, lng } = e.latlng;
        const mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
        onSelect({ lat, lng, mapUrl });
      },
    });
    return null;
  }

  return (
    <MapContainer
      center={selectedPosition || [16.8409, 96.1735]}
      zoom={13}
      style={{ height: "320px", width: "100%", borderRadius: "16px" }}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; OpenStreetMap contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapClickHandler />
      {selectedPosition && (
        <Marker position={selectedPosition} icon={defaultMarkerIcon}>
          <Popup>Selected pickup point</Popup>
        </Marker>
      )}
    </MapContainer>
  );
}

export default function CarRental() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();

  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(false);

  const [selectedCar, setSelectedCar] = useState(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [submitMsg, setSubmitMsg] = useState("");
  const [createdBooking, setCreatedBooking] = useState(null);
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    identity_type: "nrc",

    nrc_state_code: "",
    nrc_township_code: "",
    nrc_citizen_type: "N",
    nrc_number: "",

    passport_country: "MM",
    passport_number: "",

    pickup_location: "",
    pickup_lat: "",
    pickup_lng: "",
    pickup_map_url: "",

    start_date: "",
    end_date: "",
    note: "",
    payment_method: "cash",
    payment_reference: "",
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    const loadCars = async () => {
      setLoading(true);
      try {
        const res = await fetchWithAuth("/api/cars/");
        const data = await res.json().catch(() => null);
        const list = Array.isArray(data) ? data : data?.results || [];
        setCars(list);
      } catch (e) {
        console.error(e);
        setCars([]);
      } finally {
        setLoading(false);
      }
    };

    loadCars();
  }, []);

  const items = useMemo(() => cars || [], [cars]);

  const openBooking = (car) => {
    if (!ready) return;

    if (!user) {
      alert("Please login to book a car.");
      navigate("/login");
      return;
    }

    setSelectedCar(car);
    setBookingOpen(true);
    setMapOpen(false);
    setSubmitting(false);
    setSubmitMsg("");
    setCreatedBooking(null);
    setPaymentScreenshot(null);
    setErrors({});
    setForm({
      name: "",
      email: "",
      phone: "",
      identity_type: "nrc",

      nrc_state_code: "",
      nrc_township_code: "",
      nrc_citizen_type: "N",
      nrc_number: "",

      passport_country: "MM",
      passport_number: "",

      pickup_location: "",
      pickup_lat: "",
      pickup_lng: "",
      pickup_map_url: "",

      start_date: "",
      end_date: "",
      note: "",
      payment_method: "cash",
      payment_reference: "",
    });
  };

  const closeBooking = () => {
    setBookingOpen(false);
    setSelectedCar(null);
    setMapOpen(false);
    setSubmitting(false);
    setSubmitMsg("");
    setCreatedBooking(null);
    setPaymentScreenshot(null);
    setErrors({});
  };

  const onChange = (e) => {
    const { name, value } = e.target;

    if (name === "phone") {
      const cleaned = value.replace(/\D/g, "").slice(0, 11);
      setForm((p) => ({ ...p, phone: cleaned }));
      setErrors((p) => ({ ...p, phone: "" }));
      return;
    }

    if (name === "nrc_number") {
      const cleaned = value.replace(/\D/g, "").slice(0, 6);
      setForm((p) => ({ ...p, nrc_number: cleaned }));
      setErrors((p) => ({ ...p, identity: "" }));
      return;
    }

    if (name === "passport_number") {
      const cleaned = value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
      setForm((p) => ({ ...p, passport_number: cleaned }));
      setErrors((p) => ({ ...p, identity: "" }));
      return;
    }

    if (name === "pickup_location") {
      setForm((p) => ({
        ...p,
        pickup_location: value,
        pickup_map_url: buildGoogleMapUrl(p.pickup_lat, p.pickup_lng, value),
      }));
      setErrors((p) => ({ ...p, pickup_location: "" }));
      return;
    }

    if (name === "payment_method") {
      setForm((p) => ({
        ...p,
        payment_method: value,
        payment_reference: value === "cash" ? "" : p.payment_reference,
      }));

      if (value === "cash") {
        setPaymentScreenshot(null);
      }

      setErrors((p) => ({
        ...p,
        payment_reference: "",
        payment_screenshot: "",
      }));
      return;
    }

    if (name === "payment_reference") {
      setForm((p) => ({ ...p, payment_reference: value }));
      setErrors((p) => ({ ...p, payment_reference: "" }));
      return;
    }

    setForm((p) => ({ ...p, [name]: value }));
  };

  const rentalDays = daysBetween(form.start_date, form.end_date) || 0;
  const pricePerDay = Number(selectedCar?.price_per_day_mmk || 0);
  const total = rentalDays * pricePerDay;

  const identityPreview =
    form.identity_type === "passport"
      ? buildPassport(form) || "MM-A1234567"
      : buildNRC(form) || "12/LaKaNa(N)123456";

  const googleMapLink = buildGoogleMapUrl(form.pickup_lat, form.pickup_lng, form.pickup_location);

  const selectedMapPosition =
    form.pickup_lat && form.pickup_lng
      ? [Number(form.pickup_lat), Number(form.pickup_lng)]
      : null;

 const handleMapSelect = ({ lat, lng, mapUrl }) => {
  const latFixed = Number(lat).toFixed(6);
  const lngFixed = Number(lng).toFixed(6);

  setForm((prev) => ({
    ...prev,
    pickup_lat: latFixed,
    pickup_lng: lngFixed,
    pickup_map_url: mapUrl,
    pickup_location: prev.pickup_location?.trim()
      ? prev.pickup_location
      : `${latFixed}, ${lngFixed}`,
  }));

  setErrors((prev) => ({ ...prev, pickup_location: "" }));
  setMapOpen(false);
};

  const validateForm = () => {
    const nextErrors = {};

    if (!PHONE_REGEX.test(form.phone)) {
      nextErrors.phone = "Phone must be in valid Myanmar format.";
    }

    if (form.identity_type === "passport") {
      if (!PASSPORT_REGEX.test((form.passport_number || "").trim().toUpperCase())) {
        nextErrors.identity = "Passport must look like A1234567.";
      }
    } else {
      const finalNRC = buildNRC(form);
      if (!finalNRC || !NRC_NUMBER_REGEX.test(form.nrc_number || "")) {
        nextErrors.identity = "NRC must look like 12/LaKaNa(N)123456.";
      }
    }

    if (!form.start_date || !form.end_date) {
      nextErrors.date = "Please choose start date and end date.";
    } else if (new Date(form.end_date) <= new Date(form.start_date)) {
      nextErrors.date = "End date must be after start date.";
    }

    if (!form.pickup_location.trim()) {
      nextErrors.pickup_location = "Pickup location is required.";
    }

    if (!form.pickup_lat || !form.pickup_lng) {
      nextErrors.pickup_location = "Please select pickup point on map.";
    }

    if (form.payment_method === "kbzpay" && !form.payment_reference.trim()) {
      nextErrors.payment_reference = "Payment reference is required for KBZPay.";
    }

    if (form.payment_method === "kbzpay" && !paymentScreenshot) {
      nextErrors.payment_screenshot = "Payment screenshot is required for KBZPay.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submit = async (e) => {
  e.preventDefault();

  if (!ready || !user) {
    alert("Please login first.");
    navigate("/login");
    return;
  }

  if (!selectedCar) return;
  if (!validateForm()) return;

  setSubmitting(true);
  setSubmitMsg("");

  try {
    const formData = new FormData();

    formData.append("car", selectedCar.id);
    formData.append("name", form.name);
    formData.append("email", form.email);
    formData.append("phone", form.phone);
    formData.append("identity_type", form.identity_type);

    if (form.identity_type === "passport") {
      formData.append("passport_country", form.passport_country || "");
      formData.append(
        "passport_number",
        (form.passport_number || "").trim().toUpperCase()
      );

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

    formData.append("pickup_location", form.pickup_location || "");
    formData.append("pickup_lat", form.pickup_lat || "");
    formData.append("pickup_lng", form.pickup_lng || "");
    formData.append("pickup_map_url", form.pickup_map_url || googleMapLink || "");

    formData.append("start_date", form.start_date);
    formData.append("end_date", form.end_date);
    formData.append("note", form.note || "");
    formData.append("payment_method", form.payment_method);

    if (form.payment_method === "kbzpay") {
      formData.append("payment_reference", form.payment_reference || "");
      if (paymentScreenshot) {
        formData.append("payment_screenshot", paymentScreenshot);
      }
    } else {
      formData.append("payment_reference", "");
    }

    const res = await fetchWithAuth("/api/car-bookings/", {
      method: "POST",
      body: formData,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      setSubmitMsg(data?.detail || JSON.stringify(data) || "Booking failed.");
      return;
    }

    setCreatedBooking(data);

    if (form.payment_method === "cash") {
      setSubmitMsg("✅ Car booking created! You can download voucher now.");
    } else {
      setSubmitMsg("✅ Car booking created! Waiting for admin payment confirmation.");
    }
  } catch (err) {
    console.error(err);
    setSubmitMsg("❌ Network error. Please try again.");
  } finally {
    setSubmitting(false);
  }
};

  const refreshCreatedBooking = async () => {
    try {
      if (!createdBooking?.id) return null;

      const res = await fetchWithAuth(`/api/car-bookings/${createdBooking.id}/`, {
        method: "GET",
      });

      if (!res.ok) {
        setSubmitMsg("❌ Failed to refresh payment status.");
        return null;
      }

      const data = await res.json();
      setCreatedBooking(data);

      if (data.payment_method === "kbzpay") {
        if (data.payment_status === "paid") {
          setSubmitMsg("✅ Admin confirmed your KBZPay payment.");
        } else if (data.payment_status === "failed") {
          setSubmitMsg("❌ Payment failed. Please contact admin or upload again.");
        } else {
          setSubmitMsg("⏳ Waiting for admin payment confirmation.");
        }
      }

      return data;
    } catch (err) {
      console.error(err);
      setSubmitMsg("❌ Failed to refresh payment status.");
      return null;
    }
  };

  const downloadVoucher = async () => {
    try {
      if (!createdBooking?.id) return;

      const latestBooking = await refreshCreatedBooking();
      const bookingToUse = latestBooking || createdBooking;

      const res = await fetchWithAuth(
        `/api/car-bookings/${bookingToUse.id}/voucher/`,
        { method: "GET" }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));

        if (bookingToUse.payment_method === "kbzpay") {
          if (bookingToUse.payment_status === "failed") {
            setSubmitMsg("❌ Payment failed. Voucher is not available.");
          } else if (bookingToUse.payment_status !== "paid") {
            setSubmitMsg("⏳ Waiting for admin to confirm KBZPay payment.");
          } else {
            setSubmitMsg(`❌ ${data?.detail || "Failed to download voucher."}`);
          }
        } else {
          setSubmitMsg(`❌ ${data?.detail || "Failed to download voucher."}`);
        }
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `car_booking_${bookingToUse.id}_voucher.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      if (bookingToUse.payment_method === "cash") {
        setSubmitMsg("✅ Cash on Arrival voucher downloaded.");
      } else {
        setSubmitMsg("✅ Admin confirmed your KBZPay payment.");
      }
    } catch (err) {
      console.error(err);
      setSubmitMsg("❌ Failed to download voucher.");
    }
  };

  const paymentStatusLabel =
    createdBooking?.payment_method === "cash"
      ? "Cash on Arrival"
      : createdBooking?.payment_status === "paid"
      ? "Admin Confirmed"
      : createdBooking?.payment_status === "failed"
      ? "Payment Failed"
      : "Waiting Admin Confirmation";

  const paymentStatusMessage =
    createdBooking?.payment_method === "cash"
      ? "You can download your Cash on Arrival voucher now."
      : createdBooking?.payment_status === "paid"
      ? "Admin confirmed your KBZPay payment. Voucher is ready."
      : createdBooking?.payment_status === "failed"
      ? "Payment failed. Please contact admin or upload again."
      : "Booking is saved. Voucher will be ready after admin confirms payment.";

  const bookingStatusClass =
    createdBooking?.payment_method === "cash"
      ? "is-cash"
      : createdBooking?.payment_status === "paid"
      ? "is-paid"
      : createdBooking?.payment_status === "failed"
      ? "is-failed"
      : "is-pending";

  return (
    <section className="car-wrap">
      <div className="car-hero">
        <div className="car-hero-text">
          <span className="car-eyebrow">Private transport</span>
          <h2>Rent a car without the hassle</h2>
          <p>
            Pick a reliable vehicle, choose your dates, and confirm your booking
            with cash on arrival or KBZPay.
          </p>

          <div className="car-hero-actions">
            <a href="#car-list" className="car-btn car-btn-primary">
              Browse Cars
            </a>
            <div className="car-hero-note">
              Fast booking • Simple payment • Instant request
            </div>
          </div>
        </div>

        <div className="car-hero-side">
          <div className="car-hero-stat">
            <strong>{items.length}</strong>
            <span>Available cars</span>
          </div>
          <div className="car-hero-stat">
            <strong>Cash / KBZPay</strong>
            <span>Flexible payment</span>
          </div>
          <div className="car-hero-stat">
            <strong>Easy pickup</strong>
            <span>Hotel, airport, or address</span>
          </div>
        </div>
      </div>

      <div className="car-container" id="car-list">
        {loading && <div className="car-state">Loading cars...</div>}

        {!loading && items.length === 0 && (
          <div className="car-empty">
            <h3>No cars yet</h3>
            <p>Add cars from Django admin and they will show here.</p>
          </div>
        )}

        {!loading && items.length > 0 && (
          <div className="car-section-head">
            <div>
              <h3>Available Cars</h3>
              <p>Choose the vehicle that matches your trip and budget.</p>
            </div>
          </div>
        )}

        <div className="car-grid">
          {items.map((c) => (
            <div className="car-card" key={c.id}>
              <div className="car-img">
                {c.image ? (
                  <img src={toAbsUrl(c.image)} alt={c.name || "Car"} />
                ) : (
                  <div className="car-img-fallback" />
                )}

                <div className="car-price-pill">
                  <span className="num">{formatMMK(c.price_per_day_mmk)}</span>
                  <span className="unit"> MMK / day</span>
                </div>
              </div>

              <div className="car-body">
                <div className="car-title-row">
                  <div className="car-title">
                    <div className="name">{c.name}</div>
                    <div className="brand">{c.brand}</div>
                  </div>
                </div>

                <div className="car-meta">
                  <span className="tag">{c.transmission || "Auto"}</span>
                  <span className="tag">{c.fuel || "Petrol"}</span>
                  <span className="tag">{c.seats || 4} seats</span>
                </div>

                <button
                  className="car-btn car-btn-primary"
                  onClick={() => openBooking(c)}
                  type="button"
                >
                  Book Now
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {bookingOpen && selectedCar && (
        <div
          className="car-modal-overlay"
          onClick={closeBooking}
          role="dialog"
          aria-modal="true"
        >
          <div className="car-modal" onClick={(e) => e.stopPropagation()}>
            <button className="car-modal-x" onClick={closeBooking} type="button">
              ×
            </button>

            <div className="car-modal-head">
              <div className="car-modal-left">
                <h3>
                  {selectedCar.name}{" "}
                  <span className="muted">({selectedCar.brand})</span>
                </h3>
                <div className="mini">
                  <span>{selectedCar.transmission || "Auto"}</span>
                  <span>•</span>
                  <span>{selectedCar.fuel || "Petrol"}</span>
                  <span>•</span>
                  <span>{selectedCar.seats || 4} seats</span>
                </div>
              </div>

              <div className="car-modal-right">
                <div className="rate">
                  <div className="big">
                    {formatMMK(selectedCar.price_per_day_mmk)}
                  </div>
                  <div className="small">MMK / day</div>
                </div>
              </div>
            </div>

            <form className="car-form" onSubmit={submit}>
              <div className="car-form-grid">
                <label>
                  Full Name
                  <input
                    name="name"
                    value={form.name}
                    onChange={onChange}
                    placeholder="Your name"
                    required
                  />
                </label>

                <label>
                  Email
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={onChange}
                    placeholder="example@email.com"
                    required
                  />
                </label>

                <label>
                  Phone
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={onChange}
                    placeholder="09xxxxxxxxx"
                    required
                  />
                  {errors.phone && (
                    <span className="car-error">{errors.phone}</span>
                  )}
                </label>

                <label>
                  Pickup Location
                  <input
                    name="pickup_location"
                    value={form.pickup_location}
                    onChange={onChange}
                    placeholder="Hotel / Airport / Address"
                    required
                  />
                  {errors.pickup_location && (
                    <span className="car-error">{errors.pickup_location}</span>
                  )}
                </label>

                <div className="car-field-full">
                  <label>Pickup Map</label>
                  <div className="car-map-picker">
                    <button
                      type="button"
                      className="car-map-link-btn"
                      onClick={() => setMapOpen(true)}
                    >
                      Select on Map
                    </button>

                    {form.pickup_map_url && (
                      <a
                        href={form.pickup_map_url}
                        target="_blank"
                        rel="noreferrer"
                        className="car-map-link-btn"
                      >
                        View Selected Location
                      </a>
                    )}
                  </div>

                  <div className="car-helper">
                    Click "Select on Map" and tap the pickup location.
                  </div>

                  {form.pickup_lat && form.pickup_lng && (
                    <div className="car-helper">
                      Selected point: {Number(form.pickup_lat).toFixed(6)}, {Number(form.pickup_lng).toFixed(6)}
                    </div>
                  )}
                </div>

                <div className="car-field-full">
                  <label>Identity Type</label>
                  <div className="car-pay-tabs">
                    <button
                      type="button"
                      className={`car-pay-tab ${form.identity_type === "nrc" ? "is-active" : ""}`}
                      onClick={() => {
                        setForm((prev) => ({ ...prev, identity_type: "nrc" }));
                        setErrors((prev) => ({ ...prev, identity: "" }));
                      }}
                    >
                      NRC
                    </button>

                    <button
                      type="button"
                      className={`car-pay-tab ${form.identity_type === "passport" ? "is-active" : ""}`}
                      onClick={() => {
                        setForm((prev) => ({ ...prev, identity_type: "passport" }));
                        setErrors((prev) => ({ ...prev, identity: "" }));
                      }}
                    >
                      Passport
                    </button>
                  </div>
                </div>

                {form.identity_type === "nrc" ? (
                  <div className="car-field-full">
                    <label>NRC</label>
                    <div className="car-nrc-row">
                      <select
                        name="nrc_state_code"
                        value={form.nrc_state_code}
                        onChange={onChange}
                        required
                      >
                        <option value="">State</option>
                        {NRC_STATE_CODES.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>

                      <span className="car-nrc-sep">/</span>

                      <select
                        name="nrc_township_code"
                        value={form.nrc_township_code}
                        onChange={onChange}
                        required
                      >
                        <option value="">Township</option>
                        {NRC_TOWNSHIPS.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>

                      <select
                        name="nrc_citizen_type"
                        value={form.nrc_citizen_type}
                        onChange={onChange}
                      >
                        {NRC_TYPES.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>

                      <input
                        name="nrc_number"
                        value={form.nrc_number}
                        onChange={onChange}
                        placeholder="123456"
                        maxLength={6}
                        required
                      />
                    </div>

                    <div className="car-helper">
                      NRC Preview: {identityPreview}
                    </div>
                  </div>
                ) : (
                  <div className="car-field-full">
                    <label>Passport</label>
                    <div className="car-passport-row">
                      <select
                        name="passport_country"
                        value={form.passport_country}
                        onChange={onChange}
                      >
                        {PASSPORT_COUNTRIES.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>

                      <input
                        name="passport_number"
                        value={form.passport_number}
                        onChange={onChange}
                        placeholder="A1234567"
                        required
                      />
                    </div>

                    <div className="car-helper">
                      Passport Preview: {identityPreview}
                    </div>
                  </div>
                )}

                {errors.identity && (
                  <div className="car-error car-error-block">{errors.identity}</div>
                )}

                <label>
                  Start Date
                  <input
                    type="date"
                    name="start_date"
                    value={form.start_date}
                    onChange={onChange}
                    required
                  />
                </label>

                <label>
                  End Date
                  <input
                    type="date"
                    name="end_date"
                    value={form.end_date}
                    onChange={onChange}
                    required
                  />
                </label>

                <div className="car-field-full">
                  <div className="car-pay-wrap">
                    <div className="car-pay-label">Payment Method</div>

                    <div className="car-pay-tabs">
                      <button
                        type="button"
                        className={`car-pay-tab ${
                          form.payment_method === "cash" ? "is-active" : ""
                        }`}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            payment_method: "cash",
                            payment_reference: "",
                          }));
                          setPaymentScreenshot(null);
                          setErrors((prev) => ({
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
                        className={`car-pay-tab ${
                          form.payment_method === "kbzpay" ? "is-active" : ""
                        }`}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            payment_method: "kbzpay",
                          }));
                          setErrors((prev) => ({
                            ...prev,
                            payment_reference: "",
                            payment_screenshot: "",
                          }));
                        }}
                      >
                        KBZPay
                      </button>
                    </div>

                    {form.payment_method === "cash" && (
                      <div className="car-pay-card">
                        <div className="car-pay-cash">
                          You will pay in cash on arrival.
                        </div>
                      </div>
                    )}

                    {form.payment_method === "kbzpay" && (
                      <div className="car-pay-card">
                        <div className="car-pay-head">
                          <div>
                            <h4>Pay with KBZPay</h4>
                            <p>Scan the QR with KBZPay and pay the exact amount.</p>
                          </div>
                          <div className="car-pay-amount">
                            {formatMMK(total)} MMK
                          </div>
                        </div>

                        <div className="car-pay-grid">
                          <div className="car-pay-qr-box">
                            <div className="car-pay-qr">
                              <img
                                src={kbzQR}
                                alt="KBZPay QR"
                                style={{ width: "180px", borderRadius: "12px" }}
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            </div>
                            <div className="car-pay-qr-caption">
                              Merchant KBZPay QR
                            </div>
                          </div>

                          <div className="car-pay-info">
                            <div className="car-pay-step">
                              <span>1</span>
                              <p>Open KBZPay and scan the QR.</p>
                            </div>

                            <div className="car-pay-step">
                              <span>2</span>
                              <p>Pay {formatMMK(total)} MMK.</p>
                            </div>

                            <div className="car-pay-step">
                              <span>3</span>
                              <p>Enter your KBZPay reference below.</p>
                            </div>

                            <label className="car-pay-input-wrap">
                              KBZPay Reference / Transaction No.
                              <input
                                name="payment_reference"
                                value={form.payment_reference}
                                onChange={onChange}
                                placeholder="Enter payment reference"
                              />
                              {errors.payment_reference && (
                                <span className="car-error">
                                  {errors.payment_reference}
                                </span>
                              )}
                            </label>

                            <label className="car-pay-input-wrap">
                              Upload Payment Screenshot
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0] || null;
                                  setPaymentScreenshot(file);
                                  setErrors((prev) => ({
                                    ...prev,
                                    payment_screenshot: "",
                                  }));
                                }}
                              />
                              {paymentScreenshot && (
                                <div className="car-helper">
                                  Selected file: {paymentScreenshot.name}
                                </div>
                              )}
                              {errors.payment_screenshot && (
                                <span className="car-error">
                                  {errors.payment_screenshot}
                                </span>
                              )}
                            </label>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <label className="car-field-full">
                  Notes (optional)
                  <textarea
                    name="note"
                    value={form.note}
                    onChange={onChange}
                    placeholder="Any special requests?"
                    rows={3}
                  />
                </label>
              </div>

              {errors.date && (
                <div className="car-error car-error-block">{errors.date}</div>
              )}
              {submitMsg && (
                <div className="car-helper car-submit-msg">{submitMsg}</div>
              )}

              {createdBooking && (
                <div className="car-booking-box">
                  <div className="car-booking-box-head">
                    <div>
                      <h4>Booking Created</h4>
                      <p>Booking ID: {createdBooking.id}</p>
                    </div>

                    <div className={`car-booking-status ${bookingStatusClass}`}>
                      {paymentStatusLabel}
                    </div>
                  </div>

                  <div className="car-booking-summary-text">
                    Booking Status: <b>Booked</b>
                  </div>

                  <div className="car-booking-summary-text">
                    Payment Status: <b>{paymentStatusLabel}</b>
                  </div>

                  <div className="car-booking-summary-text">
                    {paymentStatusMessage}
                  </div>

                  <div className="car-booking-actions">
                    <button
                      type="button"
                      className="car-submit"
                      onClick={downloadVoucher}
                    >
                      Download Voucher PDF
                    </button>

                    {createdBooking.payment_method === "kbzpay" && (
                      <button
                        type="button"
                        className="car-outline-btn"
                        onClick={refreshCreatedBooking}
                      >
                        Refresh Payment Status
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="car-summary">
                <div>
                  <div className="label">Total days</div>
                  <div className="value">{rentalDays || 0}</div>
                </div>

                <div>
                  <div className="label">Total price</div>
                  <div className="value">{formatMMK(total)} MMK</div>
                </div>

                {!createdBooking ? (
                  <button
                    className="car-submit"
                    type="submit"
                    disabled={
                      submitting ||
                      !form.name.trim() ||
                      !form.email.trim() ||
                      !form.phone.trim() ||
                      !form.pickup_location.trim() ||
                      !form.pickup_lat ||
                      !form.pickup_lng ||
                      !form.start_date ||
                      !form.end_date ||
                      (form.identity_type === "passport"
                        ? !form.passport_number.trim()
                        : !buildNRC(form)) ||
                      (form.payment_method === "kbzpay" &&
                        (!form.payment_reference.trim() || !paymentScreenshot))
                    }
                  >
                    {submitting ? "Booking..." : "Confirm Booking"}
                  </button>
                ) : (
                  <div className="car-booked-actions">
                    <button
                      type="button"
                      className="car-outline-btn"
                      onClick={closeBooking}
                    >
                      Close
                    </button>

                    <button type="button" className="car-submit" disabled>
                      Booked
                    </button>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {mapOpen && (
        <div
          className="car-modal-overlay"
          onClick={() => setMapOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="car-modal car-map-modal" onClick={(e) => e.stopPropagation()}>
            <button className="car-modal-x" onClick={() => setMapOpen(false)} type="button">
              ×
            </button>

            <div className="car-modal-head">
              <div className="car-modal-left">
                <h3>Select Pickup Location</h3>
                <div className="mini">
                  <span>Click anywhere on the map</span>
                  <span>•</span>
                  <span>Location will auto save</span>
                </div>
              </div>
            </div>

            <div className="car-map-modal-body">
              <LocationPicker
                selectedPosition={selectedMapPosition}
                onSelect={handleMapSelect}
              />
              <div className="car-helper">
                Click the map once to save the pickup point automatically.
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}