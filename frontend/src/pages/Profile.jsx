import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import fetchWithAuth from "../utils/fetchWithAuth";

const formatMMK = (value) =>
  new Intl.NumberFormat("en-US").format(Number(value || 0));

const cardStyle = {
  background: "#ffffff",
  border: "1px solid rgba(15, 23, 42, 0.08)",
  borderRadius: 20,
  padding: 20,
  boxShadow: "0 10px 24px rgba(15, 23, 42, 0.06)",
};

const sectionTitleStyle = {
  fontSize: 20,
  fontWeight: 900,
  color: "#0f172a",
  marginBottom: 14,
};

const smallMuted = {
  color: "#64748b",
  fontSize: 14,
};

const badge = (text) => ({
  display: "inline-flex",
  alignItems: "center",
  padding: "6px 10px",
  borderRadius: 999,
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  color: "#334155",
  fontSize: 12,
  fontWeight: 800,
  marginRight: 8,
  marginTop: 8,
});

export default function Profile() {
  const { user, logout } = useAuth();

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    password: "",
  });
  const [status, setStatus] = useState("");

  const [journeyBookings, setJourneyBookings] = useState([]);
  const [tourBookings, setTourBookings] = useState([]);
  const [carBookings, setCarBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        password: "",
      });
    }
  }, [user]);

  useEffect(() => {
    const loadBookings = async () => {
      if (!user) return;
      setLoadingBookings(true);
      try {
        const [journeyRes, tourRes, carRes] = await Promise.all([
          fetchWithAuth("/api/bookings/"),
          fetchWithAuth("/api/tour-bookings/"),
          fetchWithAuth("/api/car-bookings/"),
        ]);

        const journeyData = await journeyRes.json().catch(() => []);
        const tourData = await tourRes.json().catch(() => []);
        const carData = await carRes.json().catch(() => []);

        setJourneyBookings(Array.isArray(journeyData) ? journeyData : journeyData?.results || []);
        setTourBookings(Array.isArray(tourData) ? tourData : tourData?.results || []);
        setCarBookings(Array.isArray(carData) ? carData : carData?.results || []);
      } catch (err) {
        setJourneyBookings([]);
        setTourBookings([]);
        setCarBookings([]);
      } finally {
        setLoadingBookings(false);
      }
    };

    loadBookings();
  }, [user]);

  const totalBookings = useMemo(
    () => journeyBookings.length + tourBookings.length + carBookings.length,
    [journeyBookings, tourBookings, carBookings]
  );

  const save = async (e) => {
    e.preventDefault();
    setStatus("");
    try {
      const res = await fetchWithAuth("/api/profile/", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setStatus(data?.detail || `Error ${res.status}`);
        return;
      }
      setStatus("Saved");
    } catch (err) {
      setStatus("Network error");
    }
  };

  if (!user) return <div style={{ padding: 20 }}>Loading...</div>;

  return (
    <div style={{ maxWidth: 1200, margin: "24px auto 48px", padding: "0 20px" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 24 }}>
        <div style={cardStyle}>
          <div style={sectionTitleStyle}>Profile</div>
          <p style={{ ...smallMuted, marginTop: 0 }}>
            Email: <strong style={{ color: "#0f172a" }}>{user.email}</strong>
          </p>

          <form onSubmit={save} style={{ display: "grid", gap: 12, maxWidth: 520 }}>
            <input
              placeholder="First name"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              style={{
                height: 46,
                borderRadius: 12,
                border: "1px solid #dbe4ec",
                padding: "0 14px",
              }}
            />
            <input
              placeholder="Last name"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              style={{
                height: 46,
                borderRadius: 12,
                border: "1px solid #dbe4ec",
                padding: "0 14px",
              }}
            />
            <input
              placeholder="New password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              style={{
                height: 46,
                borderRadius: 12,
                border: "1px solid #dbe4ec",
                padding: "0 14px",
              }}
            />

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="submit"
                style={{
                  minHeight: 44,
                  padding: "0 18px",
                  borderRadius: 12,
                  border: "none",
                  background: "#184c5b",
                  color: "#fff",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Save
              </button>

              <button
                type="button"
                onClick={logout}
                style={{
                  minHeight: 44,
                  padding: "0 18px",
                  borderRadius: 12,
                  border: "1px solid #dbe4ec",
                  background: "#fff",
                  color: "#334155",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Logout
              </button>
            </div>

            {status && <div style={{ ...smallMuted, marginTop: 4 }}>{status}</div>}
          </form>
        </div>

        <div style={cardStyle}>
          <div style={sectionTitleStyle}>My Bookings</div>
          <p style={{ ...smallMuted, marginTop: 0 }}>
            Total bookings: <strong style={{ color: "#0f172a" }}>{totalBookings}</strong>
          </p>

          {loadingBookings && <div style={smallMuted}>Loading booking history...</div>}

          {!loadingBookings && (
            <div style={{ display: "grid", gap: 24 }}>
              <div>
                <h3 style={{ marginBottom: 12, color: "#0f172a" }}>Journey Bookings</h3>
                {journeyBookings.length === 0 ? (
                  <div style={smallMuted}>No journey bookings yet.</div>
                ) : (
                  <div style={{ display: "grid", gap: 14 }}>
                    {journeyBookings.map((b) => (
                      <div key={`journey-${b.id}`} style={{ ...cardStyle, boxShadow: "none", padding: 16 }}>
                        <div style={{ fontWeight: 900, color: "#0f172a" }}>
                          {b.booking_code || `Booking #${b.id}`}
                        </div>
                        <div style={smallMuted}>
                          {b.start_date} → {b.end_date}
                        </div>
                        <div>
                          <span style={badge("status")}>Payment: {b.payment_status}</span>
                          <span style={badge("method")}>{b.payment_method}</span>
                          <span style={badge("price")}>{formatMMK(b.total_price_mmk)} MMK</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 style={{ marginBottom: 12, color: "#0f172a" }}>Package Bookings</h3>
                {tourBookings.length === 0 ? (
                  <div style={smallMuted}>No package bookings yet.</div>
                ) : (
                  <div style={{ display: "grid", gap: 14 }}>
                    {tourBookings.map((b) => (
                      <div key={`tour-${b.id}`} style={{ ...cardStyle, boxShadow: "none", padding: 16 }}>
                        <div style={{ fontWeight: 900, color: "#0f172a" }}>
                          {b.tour_title || `Tour Booking #${b.id}`}
                        </div>
                        <div style={smallMuted}>
                          {b.start_date} → {b.end_date}
                        </div>
                        <div>
                          <span style={badge("status")}>Payment: {b.payment_status}</span>
                          <span style={badge("method")}>{b.payment_method}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 style={{ marginBottom: 12, color: "#0f172a" }}>Car Rental Bookings</h3>
                {carBookings.length === 0 ? (
                  <div style={smallMuted}>No car rental bookings yet.</div>
                ) : (
                  <div style={{ display: "grid", gap: 14 }}>
                    {carBookings.map((b) => (
                      <div key={`car-${b.id}`} style={{ ...cardStyle, boxShadow: "none", padding: 16 }}>
                        <div style={{ fontWeight: 900, color: "#0f172a" }}>
                          Car Booking #{b.id}
                        </div>
                        <div style={smallMuted}>
                          Pickup: {b.pickup_date} • {b.days} day{Number(b.days) > 1 ? "s" : ""}
                        </div>
                        <div>
                          <span style={badge("status")}>Payment: {b.payment_status}</span>
                          <span style={badge("method")}>{b.payment_method}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}