import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import fetchWithAuth from "../utils/fetchWithAuth";
import "./Package.css";
import kbzQR from "../assets/kbzpay-qr.jpg";

const formatMMK = (value) => {
  const n = Number(value || 0);
  if (Number.isNaN(n)) return value;
  return new Intl.NumberFormat("en-US").format(n);
};

const normalizeList = (val) => {
  if (Array.isArray(val)) return val.filter(Boolean);
  if (typeof val === "string") {
    return val
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
};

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

const buildNRC = (form) => {
  const state = (form.nrc_state_code || "").trim();
  const township = (form.nrc_township_code || "").trim();
  const type = (form.nrc_citizen_type || "N").trim().toUpperCase();
  const number = String(form.nrc_number || "").replace(/\D/g, "");
  if (!state || !township || !type || !number) return "";
  return `${state}/${township}(${type})${number}`;
};

const buildPassport = (form) => {
  const country = (form.passport_country || "").trim().toUpperCase();
  const number = (form.passport_number || "").trim().toUpperCase();
  if (!number) return "";
  return country ? `${country}-${number}` : number;
};

const Package = ({ cityKey = "" }) => {
  const navigate = useNavigate();
  const { user, ready } = useAuth();

  const [tours, setTours] = useState([]);
  const [loading, setLoading] = useState(false);

  const [selected, setSelected] = useState(null);
  const [bookingTour, setBookingTour] = useState(null);

  const [durationFilter, setDurationFilter] = useState("all");
  const [budgetFilter, setBudgetFilter] = useState("all");
  const [personFilter, setPersonFilter] = useState("all");
  const [sortBy, setSortBy] = useState("default");

  const todayISO = new Date().toISOString().slice(0, 10);

  const emptyForm = {
    name: "",
    email: "",
    phone: "",
    start_date: todayISO,
    requests: "",
    identity_type: "nrc",
    nrc_state_code: "",
    nrc_township_code: "",
    nrc_citizen_type: "N",
    nrc_number: "",
    passport_country: "MM",
    passport_number: "",
    payment_method: "cash",
    payment_reference: "",
  };

  const [bookingForm, setBookingForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState("");
  const [createdBooking, setCreatedBooking] = useState(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchWithAuth("/api/tours/");
        const data = await res.json().catch(() => null);
        const list = Array.isArray(data) ? data : data?.results || [];

        const filtered = cityKey
          ? list.filter(
              (tour) =>
                String(tour.location || "").toLowerCase() === cityKey.toLowerCase()
            )
          : list;

        setTours(filtered);
      } catch (e) {
        console.error(e);
        setTours([]);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [cityKey]);

  const getDurationCategory = (duration = "") => {
    const value = String(duration).toLowerCase().trim();

    if (!value) return "other";
    if (value.includes("1d") || value.includes("1 day")) return "1d";
    if (
      value.includes("2d") ||
      value.includes("2 day") ||
      value.includes("1night") ||
      value.includes("1 night")
    ) {
      return "2d1n";
    }
    if (
      value.includes("3d") ||
      value.includes("3 day") ||
      value.includes("4d") ||
      value.includes("4 day") ||
      value.includes("5d") ||
      value.includes("5 day")
    ) {
      return "3dplus";
    }
    return "other";
  };

  const getBudgetCategory = (price) => {
    const n = Number(price || 0);
    if (n < 100000) return "under100";
    if (n <= 200000) return "100to200";
    return "above200";
  };

  const getPersonCategory = (maxPeople) => {
    const n = Number(maxPeople || 0);
    if (n <= 2) return "1to2";
    if (n <= 4) return "3to4";
    if (n <= 6) return "5to6";
    return "7plus";
  };

  const getPaymentStatusLabel = (booking) => {
    if (!booking) return "";
    if (booking.payment_method === "cash") return "Cash on Arrival";
    if (booking.payment_status === "paid") return "Admin Confirmed";
    if (booking.payment_status === "failed") return "Failed";
    return "Waiting Admin Confirmation";
  };

  const getPaymentStatusMessage = (booking) => {
    if (!booking) return "";
    if (booking.payment_method === "cash") {
      return "You can download your Cash on Arrival voucher now.";
    }
    if (booking.payment_status === "paid") {
      return "Admin confirmed your KBZPay payment. Voucher is ready.";
    }
    if (booking.payment_status === "failed") {
      return "Your KBZPay payment was marked as failed by admin. Please retry payment or contact support.";
    }
    return "Booking is saved. Voucher will be ready after admin confirms payment.";
  };

  const items = useMemo(() => {
    let list = [...(tours || [])];

    if (durationFilter !== "all") {
      list = list.filter(
        (tour) => getDurationCategory(tour.duration) === durationFilter
      );
    }

    if (budgetFilter !== "all") {
      list = list.filter(
        (tour) => getBudgetCategory(tour.price) === budgetFilter
      );
    }

    if (personFilter !== "all") {
      list = list.filter(
        (tour) => getPersonCategory(tour.max_people) === personFilter
      );
    }

    if (sortBy === "low-high") {
      list.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (sortBy === "high-low") {
      list.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    }

    return list;
  }, [tours, durationFilter, budgetFilter, personFilter, sortBy]);

  const identityPreview =
    bookingForm.identity_type === "passport"
      ? buildPassport(bookingForm) || "MM-A1234567"
      : buildNRC(bookingForm) || "12/LaKaNa(N)123456";

  const validateForm = () => {
    const nextErrors = {};

    if (!PHONE_REGEX.test(bookingForm.phone)) {
      nextErrors.phone = "Phone must be in valid Myanmar format.";
    }

    if (bookingForm.identity_type === "passport") {
      if (!PASSPORT_REGEX.test((bookingForm.passport_number || "").trim().toUpperCase())) {
        nextErrors.identity = "Passport must look like A1234567.";
      }
    } else {
      const finalNRC = buildNRC(bookingForm);
      if (!finalNRC || !NRC_NUMBER_REGEX.test(bookingForm.nrc_number || "")) {
        nextErrors.identity = "NRC must look like 12/LaKaNa(N)123456.";
      }
    }

    if (
      bookingForm.payment_method === "kbzpay" &&
      !bookingForm.payment_reference.trim()
    ) {
      nextErrors.payment_reference = "Payment reference is required for KBZPay.";
    }

    if (bookingForm.payment_method === "kbzpay" && !paymentScreenshot) {
      nextErrors.payment_screenshot = "Payment screenshot is required for KBZPay.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const openBooking = (tour) => {
    if (!ready) return;

    if (!user) {
      alert("Please login to book a package.");
      navigate("/login");
      return;
    }

    setBookingTour(tour);
    setBookingForm({
      ...emptyForm,
      start_date: todayISO,
    });
    setErrors({});
    setPaymentScreenshot(null);
    setSubmitting(false);
    setSubmitMsg("");
    setCreatedBooking(null);
  };

  const closeBooking = () => {
    setBookingTour(null);
    setErrors({});
    setPaymentScreenshot(null);
    setSubmitting(false);
    setSubmitMsg("");
    setCreatedBooking(null);
  };

  const onBookingChange = (e) => {
    const { name, value } = e.target;

    if (name === "phone") {
      const cleaned = value.replace(/\D/g, "").slice(0, 11);
      setBookingForm((prev) => ({ ...prev, phone: cleaned }));
      setErrors((prev) => ({ ...prev, phone: "" }));
      return;
    }

    if (name === "nrc_number") {
      const cleaned = value.replace(/\D/g, "").slice(0, 6);
      setBookingForm((prev) => ({ ...prev, nrc_number: cleaned }));
      setErrors((prev) => ({ ...prev, identity: "" }));
      return;
    }

    if (name === "passport_number") {
      const cleaned = value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
      setBookingForm((prev) => ({ ...prev, passport_number: cleaned }));
      setErrors((prev) => ({ ...prev, identity: "" }));
      return;
    }

    if (name === "payment_method") {
      setBookingForm((prev) => ({
        ...prev,
        payment_method: value,
        payment_reference: value === "cash" ? "" : prev.payment_reference,
      }));
      if (value === "cash") {
        setPaymentScreenshot(null);
      }
      setErrors((prev) => ({
        ...prev,
        payment_reference: "",
        payment_screenshot: "",
      }));
      return;
    }

    if (name === "payment_reference") {
      setBookingForm((prev) => ({ ...prev, payment_reference: value }));
      setErrors((prev) => ({ ...prev, payment_reference: "" }));
      return;
    }

    setBookingForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const submitBooking = async (e) => {
    e.preventDefault();

    if (!ready || !user) {
      alert("Please login to book a package.");
      navigate("/login");
      return;
    }

    if (!bookingTour?.id) {
      alert("Please select a tour again.");
      return;
    }

    if (!validateForm()) return;

    setSubmitting(true);
    setSubmitMsg("");

    try {
      const formData = new FormData();

      formData.append("tour", bookingTour.id);
      formData.append("name", bookingForm.name);
      formData.append("email", bookingForm.email);
      formData.append("phone", bookingForm.phone);
      formData.append("identity_type", bookingForm.identity_type);

      if (bookingForm.identity_type === "passport") {
        formData.append("passport_country", bookingForm.passport_country);
        formData.append("passport_number", bookingForm.passport_number.trim().toUpperCase());
      } else {
        formData.append("nrc_state_code", bookingForm.nrc_state_code);
        formData.append("nrc_township_code", bookingForm.nrc_township_code);
        formData.append("nrc_citizen_type", bookingForm.nrc_citizen_type);
        formData.append("nrc_number", bookingForm.nrc_number);
      }

      formData.append("travelers", 1);
      formData.append("start_date", bookingForm.start_date);
      formData.append("end_date", bookingForm.start_date);
      formData.append("special_requests", bookingForm.requests || "");
      formData.append("payment_method", bookingForm.payment_method);

      if (bookingForm.payment_method === "kbzpay") {
        formData.append("payment_reference", bookingForm.payment_reference);
        if (paymentScreenshot) {
          formData.append("payment_screenshot", paymentScreenshot);
        }
      }

      const res = await fetchWithAuth("/api/tour-bookings/", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        if (res.status === 401) {
          alert("Session expired. Please login again.");
          navigate("/login");
          return;
        }
        alert(data?.detail || JSON.stringify(data) || "Booking failed");
        return;
      }

      setCreatedBooking(data);

      if (bookingForm.payment_method === "cash") {
        setSubmitMsg("✅ Booked successfully! You can download your voucher now.");
      } else {
        setSubmitMsg("✅ Booked successfully! Waiting for admin payment confirmation.");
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

      const res = await fetchWithAuth(`/api/tour-bookings/${createdBooking.id}/`, {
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

      const res = await fetchWithAuth(
        `/api/tour-bookings/${bookingToUse.id}/voucher/`,
        { method: "GET" }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));

        if (bookingToUse.payment_method === "kbzpay") {
          if (bookingToUse.payment_status === "failed") {
            setSubmitMsg("❌ Your KBZPay payment was marked as failed by admin.");
          } else if (bookingToUse.payment_status !== "paid") {
            setSubmitMsg("⏳ Booking is created. Waiting for admin to confirm KBZPay payment.");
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
      a.download = `tour_booking_${bookingToUse.id}_voucher.pdf`;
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

  return (
    <section className="pkg-wrap">
      <div className="pkg-hero">
        <div className="pkg-hero-copy">
          <div className="pkg-eyebrow">Travel packages</div>
          <h2 className="pkg-title">Discover Packages</h2>
          <p className="pkg-subtitle">
            Find curated tours with clean pricing, flexible booking, and
            everything you need in one place.
          </p>
        </div>

        <div className="pkg-hero-stats">
          <div className="pkg-stat-card">
            <span className="pkg-stat-number">{items.length}</span>
            <span className="pkg-stat-label">Available packages</span>
          </div>
        </div>
      </div>

      <div className="pkg-filterbar">
        <div className="pkg-filtergroup">
          <label className="pkg-filterlabel" htmlFor="duration-filter">
            Duration
          </label>
          <select
            id="duration-filter"
            className="pkg-filterselect"
            value={durationFilter}
            onChange={(e) => setDurationFilter(e.target.value)}
          >
            <option value="all">All Duration</option>
            <option value="1d">1 Day</option>
            <option value="2d1n">2D / 1 Night</option>
            <option value="3dplus">3+ Days</option>
          </select>
        </div>

        <div className="pkg-filtergroup">
          <label className="pkg-filterlabel" htmlFor="budget-filter">
            Budget
          </label>
          <select
            id="budget-filter"
            className="pkg-filterselect"
            value={budgetFilter}
            onChange={(e) => setBudgetFilter(e.target.value)}
          >
            <option value="all">All Budget</option>
            <option value="under100">Below 100,000 MMK</option>
            <option value="100to200">100,000 - 200,000 MMK</option>
            <option value="above200">200,000+ MMK</option>
          </select>
        </div>

        <div className="pkg-filtergroup">
          <label className="pkg-filterlabel" htmlFor="person-filter">
            Persons
          </label>
          <select
            id="person-filter"
            className="pkg-filterselect"
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
          >
            <option value="all">All Persons</option>
            <option value="1to2">1 - 2 Persons</option>
            <option value="3to4">3 - 4 Persons</option>
            <option value="5to6">5 - 6 Persons</option>
            <option value="7plus">7+ Persons</option>
          </select>
        </div>

        <div className="pkg-filtergroup">
          <label className="pkg-filterlabel" htmlFor="sort-filter">
            Sort
          </label>
          <select
            id="sort-filter"
            className="pkg-filterselect"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="default">Default</option>
            <option value="low-high">Price Low to High</option>
            <option value="high-low">Price High to Low</option>
          </select>
        </div>
      </div>

      {loading && <div className="pkg-empty">Loading packages...</div>}
      {!loading && items.length === 0 && (
        <div className="pkg-empty">No packages yet.</div>
      )}

      <div className="pkg-list">
        {items.map((t) => {
          const places = normalizeList(t.places_to_visit);
          return (
            <article className="pkg-card" key={t.id}>
              <div className="pkg-imgwrap">
                <div className="pkg-img">
                  {t.image ? (
                    <img src={t.image} alt={t.title} />
                  ) : (
                    <div className="pkg-img-fallback" />
                  )}
                </div>
              </div>

              <div className="pkg-content">
                <div className="pkg-topline">
                  <h3 className="pkg-name">{t.title}</h3>
                  {t.duration && <span className="pkg-badge">{t.duration}</span>}
                </div>

                <p className="pkg-desc">
                  {places.length > 0
                    ? `Visit ${places.slice(0, 3).join(", ")}${
                        places.length > 3 ? " and more." : "."
                      }`
                    : "Carefully designed travel package for a smooth and memorable trip."}
                </p>

                {t.max_people && (
                  <div className="pkg-persons">
                    <span className="pkg-persons-icon">👥</span>
                    <span className="pkg-persons-text">
                      Package counted for {t.max_people} persons
                    </span>
                  </div>
                )}

                <div className="pkg-features">
                  <span className="pkg-featurechip">Curated itinerary</span>
                  <span className="pkg-featurechip">Flexible booking</span>
                  <span className="pkg-featurechip">Best for travelers</span>
                </div>
              </div>

              <div className="pkg-side">
                <div className="pkg-pricebox">
                  <div className="pkg-price-label">Starting from</div>
                  <div className="pkg-price-num">{formatMMK(t.price)}</div>
                  <div className="pkg-price-unit">MMK / package</div>
                </div>

                <div className="pkg-actions">
                  <button
                    className="pkg-btn pkg-btn-outline"
                    type="button"
                    onClick={() => setSelected(t)}
                  >
                    View Details
                  </button>

                  <button
                    className="pkg-btn pkg-btn-solid"
                    type="button"
                    onClick={() => openBooking(t)}
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {selected && (
        <div
          className="pkg-modal-overlay"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="pkg-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="pkg-modal-x"
              onClick={() => setSelected(null)}
              type="button"
            >
              ×
            </button>

            <div className="pkg-modal-head">
              <div>
                <h3 className="pkg-modal-title">{selected.title}</h3>
                {selected.duration && (
                  <span className="pkg-badge">{selected.duration}</span>
                )}
              </div>

              <div className="pkg-modal-price">
                {formatMMK(selected.price)} MMK / package
              </div>
            </div>

            <hr className="pkg-sep" />

            <div className="pkg-modal-body">
              <div className="pkg-block">
                <h4>Places to Visit</h4>
                <ul>
                  {normalizeList(selected.places_to_visit).map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>

              <div className="pkg-block">
                <h4>Services Included</h4>
                <ul>
                  {normalizeList(selected.services_included).map((x, i) => (
                    <li key={i}>{x}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {bookingTour && (
        <div
          className="bk-overlay"
          onClick={closeBooking}
          role="dialog"
          aria-modal="true"
        >
          <div className="bk-modal" onClick={(e) => e.stopPropagation()}>
            <button className="bk-x" onClick={closeBooking} type="button">
              ×
            </button>

            <form className="bk-form" onSubmit={submitBooking}>
              <div className="bk-heading">Booking: {bookingTour.title}</div>

              <label className="bk-label">
                Name
                <input
                  className="bk-input"
                  name="name"
                  value={bookingForm.name}
                  onChange={onBookingChange}
                  placeholder="Enter your full name"
                  required
                />
              </label>

              <label className="bk-label">
                Email
                <input
                  className="bk-input"
                  type="email"
                  name="email"
                  value={bookingForm.email}
                  onChange={onBookingChange}
                  placeholder="example@email.com"
                  required
                />
              </label>

              <label className="bk-label">
                Phone Number
                <input
                  className={`bk-input ${errors.phone ? "bk-input-error" : ""}`}
                  name="phone"
                  value={bookingForm.phone}
                  onChange={onBookingChange}
                  placeholder="09xxxxxxxxx"
                  maxLength={11}
                  required
                />
                {errors.phone && <span className="bk-error">{errors.phone}</span>}
              </label>

              <div className="bk-label">
                Identity Type
                <div className="bk-pay-tabs">
                  <button
                    type="button"
                    className={`bk-pay-tab ${
                      bookingForm.identity_type === "nrc" ? "is-active" : ""
                    }`}
                    onClick={() => {
                      setBookingForm((prev) => ({ ...prev, identity_type: "nrc" }));
                      setErrors((prev) => ({ ...prev, identity: "" }));
                    }}
                  >
                    NRC
                  </button>

                  <button
                    type="button"
                    className={`bk-pay-tab ${
                      bookingForm.identity_type === "passport" ? "is-active" : ""
                    }`}
                    onClick={() => {
                      setBookingForm((prev) => ({ ...prev, identity_type: "passport" }));
                      setErrors((prev) => ({ ...prev, identity: "" }));
                    }}
                  >
                    Passport
                  </button>
                </div>
              </div>

              {bookingForm.identity_type === "nrc" ? (
                <div className="bk-label">
                  NRC
                  <div className="bk-nrc-row">
                    <select
                      className={`bk-input ${errors.identity ? "bk-input-error" : ""}`}
                      name="nrc_state_code"
                      value={bookingForm.nrc_state_code}
                      onChange={onBookingChange}
                      required
                    >
                      <option value="">State</option>
                      {NRC_STATE_CODES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>

                    <span className="bk-nrc-sep">/</span>

                    <select
                      className={`bk-input ${errors.identity ? "bk-input-error" : ""}`}
                      name="nrc_township_code"
                      value={bookingForm.nrc_township_code}
                      onChange={onBookingChange}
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
                      className={`bk-input bk-nrc-type ${errors.identity ? "bk-input-error" : ""}`}
                      name="nrc_citizen_type"
                      value={bookingForm.nrc_citizen_type}
                      onChange={onBookingChange}
                    >
                      {NRC_TYPES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>

                    <input
                      className={`bk-input ${errors.identity ? "bk-input-error" : ""}`}
                      name="nrc_number"
                      value={bookingForm.nrc_number}
                      onChange={onBookingChange}
                      placeholder="123456"
                      maxLength={6}
                      required
                    />
                  </div>

                  <div className="bk-nrc-preview">
                    NRC Preview: {identityPreview}
                  </div>
                </div>
              ) : (
                <div className="bk-label">
                  Passport
                  <div className="bk-passport-row">
                    <select
                      className={`bk-input ${errors.identity ? "bk-input-error" : ""}`}
                      name="passport_country"
                      value={bookingForm.passport_country}
                      onChange={onBookingChange}
                    >
                      {PASSPORT_COUNTRIES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>

                    <input
                      className={`bk-input ${errors.identity ? "bk-input-error" : ""}`}
                      name="passport_number"
                      value={bookingForm.passport_number}
                      onChange={onBookingChange}
                      placeholder="A1234567"
                      required
                    />
                  </div>

                  <div className="bk-nrc-preview">
                    Passport Preview: {identityPreview}
                  </div>
                </div>
              )}

              {errors.identity && <span className="bk-error">{errors.identity}</span>}

              <label className="bk-label">
                Start Date
                <input
                  className="bk-input"
                  type="date"
                  name="start_date"
                  value={bookingForm.start_date}
                  min={todayISO}
                  onChange={onBookingChange}
                  required
                />
              </label>

              <div className="bk-pay-wrap">
                <div className="bk-pay-label">Payment Method</div>

                <div className="bk-pay-tabs">
                  <button
                    type="button"
                    className={`bk-pay-tab ${
                      bookingForm.payment_method === "cash" ? "is-active" : ""
                    }`}
                    onClick={() =>
                      setBookingForm((prev) => ({
                        ...prev,
                        payment_method: "cash",
                        payment_reference: "",
                      }))
                    }
                  >
                    Cash on Arrival
                  </button>

                  <button
                    type="button"
                    className={`bk-pay-tab ${
                      bookingForm.payment_method === "kbzpay" ? "is-active" : ""
                    }`}
                    onClick={() =>
                      setBookingForm((prev) => ({
                        ...prev,
                        payment_method: "kbzpay",
                      }))
                    }
                  >
                    KBZPay
                  </button>
                </div>

                {bookingForm.payment_method === "cash" && (
                  <div className="bk-pay-card">
                    <div className="bk-pay-cash">
                      You will pay in cash on arrival.
                    </div>
                  </div>
                )}

                {bookingForm.payment_method === "kbzpay" && (
                  <div className="bk-pay-card">
                    <div className="bk-pay-head">
                      <div>
                        <h4>Pay with KBZPay</h4>
                        <p>Scan the QR with KBZPay and pay the exact amount.</p>
                      </div>
                      <div className="bk-pay-amount">
                        {formatMMK(bookingTour.price)} MMK
                      </div>
                    </div>

                    <div className="bk-pay-grid">
                      <div className="bk-pay-qr-box">
                        <div className="bk-pay-qr">
                          <img
                            src={kbzQR}
                            alt="KBZPay QR"
                            style={{ width: "180px", borderRadius: "12px" }}
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        </div>
                        <div className="bk-pay-qr-caption">
                          Merchant KBZPay QR
                        </div>
                      </div>

                      <div className="bk-pay-info">
                        <div className="bk-pay-step">
                          <span>1</span>
                          <p>Open KBZPay and scan the QR.</p>
                        </div>

                        <div className="bk-pay-step">
                          <span>2</span>
                          <p>Pay {formatMMK(bookingTour.price)} MMK.</p>
                        </div>

                        <div className="bk-pay-step">
                          <span>3</span>
                          <p>Enter your KBZPay reference below.</p>
                        </div>

                        <label className="bk-label bk-pay-input-wrap">
                          KBZPay Reference / Transaction No.
                          <input
                            className={`bk-input ${
                              errors.payment_reference ? "bk-input-error" : ""
                            }`}
                            name="payment_reference"
                            value={bookingForm.payment_reference}
                            onChange={onBookingChange}
                            placeholder="Enter payment reference"
                          />
                          {errors.payment_reference && (
                            <span className="bk-error">
                              {errors.payment_reference}
                            </span>
                          )}
                        </label>

                        <label className="bk-label bk-pay-input-wrap">
                          Upload Payment Screenshot
                          <input
                            className={`bk-input ${
                              errors.payment_screenshot ? "bk-input-error" : ""
                            }`}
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
                            <span className="bk-nrc-preview">
                              Selected file: {paymentScreenshot.name}
                            </span>
                          )}
                          {errors.payment_screenshot && (
                            <span className="bk-error">
                              {errors.payment_screenshot}
                            </span>
                          )}
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <label className="bk-label">
                Special Requests <span className="bk-opt">(Optional)</span>
                <textarea
                  className="bk-textarea"
                  name="requests"
                  value={bookingForm.requests}
                  onChange={onBookingChange}
                  placeholder="Anything we should know?"
                  rows={4}
                />
              </label>

              {submitMsg && <div className="bk-nrc-preview">{submitMsg}</div>}

              {createdBooking && (
                <div className="bk-booking-summary">
                  <div className="bk-booking-summary-title">Booking Created</div>

                  <div className="bk-booking-summary-text">
                    Booking ID: <b>{createdBooking.id}</b>
                  </div>

                  <div className="bk-booking-summary-text">
                    Booking Status: <b>Booked</b>
                  </div>

                  <div className="bk-booking-summary-text">
                    Payment Status: <b>{getPaymentStatusLabel(createdBooking)}</b>
                  </div>

                  <div className="bk-booking-summary-text">
                    {getPaymentStatusMessage(createdBooking)}
                  </div>

                  <div className="bk-booking-summary-actions">
                    <button
                      type="button"
                      className="bk-btn bk-btn-primary"
                      onClick={downloadVoucher}
                    >
                      Download Voucher PDF
                    </button>

                    {createdBooking.payment_method === "kbzpay" && (
                      <button
                        type="button"
                        className="bk-btn bk-btn-cancel"
                        onClick={refreshCreatedBooking}
                      >
                        Refresh Payment Status
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="bk-sep" />

              <div className="bk-actions">
                <button
                  type="button"
                  className="bk-btn bk-btn-cancel"
                  onClick={closeBooking}
                  disabled={submitting}
                >
                  {createdBooking ? "Close" : "Cancel"}
                </button>

                {!createdBooking ? (
                  <button
                    type="submit"
                    className="bk-btn bk-btn-primary"
                    disabled={
                      submitting ||
                      !bookingForm.name.trim() ||
                      !bookingForm.email.trim() ||
                      !bookingForm.phone.trim() ||
                      (bookingForm.identity_type === "passport"
                        ? !bookingForm.passport_number.trim()
                        : !buildNRC(bookingForm)) ||
                      (bookingForm.payment_method === "kbzpay" &&
                        (!bookingForm.payment_reference.trim() || !paymentScreenshot))
                    }
                  >
                    {submitting ? "Booking..." : "Book Now"}
                  </button>
                ) : (
                  <button type="button" className="bk-btn bk-btn-primary" disabled>
                    Booked
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

export default Package;