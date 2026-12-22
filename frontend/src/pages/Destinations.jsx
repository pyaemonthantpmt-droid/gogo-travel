import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import PlaceCard from "../components/PlaceCard";
import Footer from "../components/Footer";
import "./Destinations.css";

/* filename basenames in src/assets (no extension) */
const FILENAME_MAP = {
  yangon: "y1",
  bagan: "b1",
  taunggyi: "t1",
  mandalay: "m1",
  pyin_oo_lwin: "py1",
  pyin: "py1",
  kalaw: "k1",
};

function resolveLocalImage(basename) {
  if (!basename) return null;
  const exts = ["jpg", "jpeg", "png", "webp", "gif"];
  for (let ext of exts) {
    try {
      const img = require(`../assets/${basename}.${ext}`);
      if (img) return img;
    } catch (e) {
      // continue
    }
  }
  return null;
}

/* Desired order of keys for visual layout; CSS uses named grid-areas above */
const DESIRED_ORDER = [
  "yangon",
  "bagan",
  "taunggyi",
  "mandalay",
  "pyin_oo_lwin",
  "kalaw",
];

const Destinations = () => {
  const navigate = useNavigate();
  const [places, setPlaces] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/destinations/")
      .then(async (res) => {
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          throw new Error(`Status ${res.status}: ${txt}`);
        }
        return res.json();
      })
      .then((data) => {
        // Normalize by city_key (lowercased)
        const byKey = {};
        (data || []).forEach((d) => {
          const key = (d.city_key || d.name || "").toString().toLowerCase();
          const filename = FILENAME_MAP[key];
          const localImg = filename ? resolveLocalImage(filename) : null;
          const image = localImg || d.image || "";
          byKey[key] = { ...d, image, city_key: key };
        });

        // Build ordered array per DESIRED_ORDER; append extras after
        const ordered = [];
        DESIRED_ORDER.forEach((k) => {
          if (byKey[k]) ordered.push(byKey[k]);
        });
        Object.keys(byKey).forEach((k) => {
          if (!DESIRED_ORDER.includes(k)) ordered.push(byKey[k]);
        });

        setPlaces(ordered);
      })
      .catch((err) => {
        console.error("Failed to fetch destinations:", err);
        setError(err.message || "Failed to fetch destinations");
      });
  }, []);

  if (error)
    return <div style={{ color: "red" }}>Error loading destinations: {error}</div>;

  return (
    <>
      <section className="destinations-section">
        <span className="destinations-badge">Explore</span>
        <h2 className="dest-heading">Destinations</h2>

        <div className="destinations-grid">
          {places.map((place, i) => {
            const areaKey = place?.city_key || `item-${i}`;
            const areaClass = `dest-card-wrap area-${areaKey}`;

            return (
              <div key={areaKey} className={areaClass}>
                <PlaceCard
                  place={place}
                  variant="destination"
                  onClick={() =>
                    navigate(`/place-detail/${place.city_key || place.id}`)
                  }
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer at the bottom */}
      <Footer />
    </>
  );
};

export default Destinations;
