import React, { useMemo, useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import {
  FaLandmark,
  FaSpa,
  FaUtensils,
  FaBoxOpen,
  FaRoute,
  FaStar,
  FaPhoneAlt,
  FaUsers,
  FaRegFileAlt,
  FaMapMarkedAlt,
  FaWifi,
  FaCoffee,
  FaSwimmer,
  FaSnowflake,
  FaChild,
  FaDumbbell,
  FaSmokingBan,
  FaCheckCircle,
} from "react-icons/fa";

import CarRental from "../pages/CarRental";
import PlanYourJourney from "../pages/PlanYourJourney";
import Package from "../pages/Package";
import PlaceCard from "../components/PlaceCard";
import "./PlaceDetail.css";
import Footer from "../components/Footer";

const PLACE_IMAGE_KEYWORDS = [
  { keyword: "shwedagon", file: "shwedagon" },
  { keyword: "sule", file: "sule" },
  { keyword: "chauk", file: "chaukhtatgyi" },
  { keyword: "nga htat", file: "ngahtat" },
  { keyword: "kandaw", file: "kandawgyi" },
  { keyword: "inya", file: "inya" },
  { keyword: "bogyoke", file: "bogyoke" },
  { keyword: "circular", file: "circular" },

  { keyword: "scott", file: "Scott Hostel" },
  { keyword: "hood", file: "HOOD HOSTEL" },
  { keyword: "hostel9", file: "Hostel9" },
  { keyword: "space boutique", file: "Space Boutique Hostel" },
  { keyword: "check in", file: "Check In @ Downtown Yangon Hostel" },
  { keyword: "baobab", file: "BaobaBed" },
  { keyword: "htinn", file: "Htinn Yue Tann Hostel" },
  { keyword: "nest", file: "Nest Hostel Yangon" },

  { keyword: "999", file: "999 Shan Noodle House" },
  { keyword: "aung mingalar", file: "AungMin" },
  { keyword: "aung thu", file: "AungThukha" },
  { keyword: "shan yoe", file: "Shan Yoe Yar" },
  { keyword: "pwint", file: "Pwint Thit San" },
  { keyword: "saung", file: "saunglay" },
  { keyword: "c k kitchen", file: "C K Kitchen" },
  { keyword: "phai", file: "Phai Lin" },
];

const RELAXATION_FILTERS = [
  "Budget",
  "Top rated",
  "Private room",
  "Shared dorm",
  "Family-friendly",
  "Solo-friendly",
];

function resolveLocalImage(basename) {
  if (!basename) return null;
  const exts = ["jpg", "jpeg", "png", "webp", "gif"];
  for (let ext of exts) {
    try {
      const img = require(`../assets/${basename}.${ext}`);
      if (img) return img;
    } catch (e) {}
  }
  return null;
}

function mapTitleToImage(title, backendImage) {
  const t = (title || "").toLowerCase();
  for (let map of PLACE_IMAGE_KEYWORDS) {
    if (t.includes(map.keyword)) {
      const img = resolveLocalImage(map.file);
      if (img) return img;
    }
  }
  return backendImage || null;
}

const formatMMK = (value) => {
  const n = Number(value || 0);
  if (Number.isNaN(n)) return value;
  return new Intl.NumberFormat("en-US").format(n);
};

const getStartingPrice = (place) => {
  const roomTypes = Array.isArray(place?.room_types) ? place.room_types : [];
  const roomPrices = roomTypes
    .map((room) => Number(room.price_mmk || 0))
    .filter((price) => !Number.isNaN(price) && price > 0);

  if (roomPrices.length > 0) return Math.min(...roomPrices);
  return Number(place?.price_mmk || 0);
};

const hasPrivateRoom = (place) => {
  const roomTypes = Array.isArray(place?.room_types) ? place.room_types : [];
  return roomTypes.some((room) => room.inventory_type === "rooms");
};

const hasSharedDorm = (place) => {
  const roomTypes = Array.isArray(place?.room_types) ? place.room_types : [];
  return roomTypes.some((room) => room.inventory_type === "beds");
};

const isFamilyFriendly = (place) => {
  const roomTypes = Array.isArray(place?.room_types) ? place.room_types : [];
  return roomTypes.some((room) => {
    const name = String(room.name || "").toLowerCase();
    const capacity = Number(room.capacity || 0);
    return name.includes("family") || capacity >= 3;
  });
};

const isSoloFriendly = (place) => {
  const roomTypes = Array.isArray(place?.room_types) ? place.room_types : [];
  return roomTypes.some((room) => {
    const capacity = Number(room.capacity || 0);
    return room.inventory_type === "beds" || capacity === 1;
  });
};

const getAmenityIcon = (amenity) => {
  const text = String(amenity || "").toLowerCase();

  if (text.includes("wifi") || text.includes("wi-fi")) return <FaWifi />;
  if (text.includes("breakfast")) return <FaCoffee />;
  if (text.includes("pool")) return <FaSwimmer />;
  if (text.includes("air") || text.includes("ac")) return <FaSnowflake />;
  if (text.includes("kid") || text.includes("family")) return <FaChild />;
  if (text.includes("restaurant") || text.includes("dining")) return <FaUtensils />;
  if (text.includes("fitness") || text.includes("gym")) return <FaDumbbell />;
  if (text.includes("smoke")) return <FaSmokingBan />;

  return <FaCheckCircle />;
};

const PlaceDetail = () => {
  const { city } = useParams();
  const cityKey = (city || "yangon").toLowerCase();

  const [activeTab, setActiveTab] = useState("iconic");
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [activeFilter, setActiveFilter] = useState("All");
  const [modalSection, setModalSection] = useState("overview");

  const [cityData, setCityData] = useState({
    iconic: [],
    relaxation: [],
    restaurants: [],
    packages: [],
  });

  useEffect(() => {
    fetch(`/api/destinations/${cityKey}/detail/`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load city detail");
        return res.json();
      })
      .then((data) => {
        const enriched = {
          iconic: [],
          relaxation: [],
          restaurants: [],
          packages: [],
        };

        Object.keys(enriched).forEach((tab) => {
          enriched[tab] = (data?.[tab] || []).map((p) => ({
            ...p,
            image: mapTitleToImage(p.title || p.name || "", p.image),
          }));
        });

        setCityData(enriched);
      })
      .catch((err) => {
        console.error(err);
        setCityData({ iconic: [], relaxation: [], restaurants: [], packages: [] });
      });
  }, [cityKey]);

  useEffect(() => {
    setActiveFilter("All");
  }, [activeTab]);

  const cards = useMemo(() => {
    const baseCards = cityData?.[activeTab] || [];

    if (activeTab !== "relaxation" || activeFilter === "All") {
      return baseCards;
    }

    if (activeFilter === "Budget") {
      return [...baseCards].sort((a, b) => getStartingPrice(a) - getStartingPrice(b));
    }

    if (activeFilter === "Top rated") {
      return [...baseCards].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    }

    if (activeFilter === "Private room") {
      return baseCards.filter(hasPrivateRoom);
    }

    if (activeFilter === "Shared dorm") {
      return baseCards.filter(hasSharedDorm);
    }

    if (activeFilter === "Family-friendly") {
      return baseCards.filter(isFamilyFriendly);
    }

    if (activeFilter === "Solo-friendly") {
      return baseCards.filter(isSoloFriendly);
    }

    return baseCards;
  }, [cityData, activeTab, activeFilter]);

  const showMapModal =
    activeTab === "iconic" || activeTab === "relaxation" || activeTab === "restaurants";

  const openPlaceOverview = (place) => {
    setSelectedPlace(place);
    setModalSection("overview");
  };

  const openPlaceLocation = (place) => {
    setSelectedPlace(place);
    setModalSection("location");
  };

  const closePlaceModal = () => {
    setSelectedPlace(null);
    setModalSection("overview");
  };

  return (
    <div className="detail-page pd-scope">
      <div className="pdnav-box">
        <div className="pdnav-left">
          <button
            className={`pdnav-tab ${activeTab === "iconic" ? "active" : ""}`}
            onClick={() => setActiveTab("iconic")}
            type="button"
          >
            <span className="pdnav-icon"><FaLandmark /></span>
            <div className="pdnav-text"><span className="pdnav-label">Iconic spots</span></div>
          </button>

          <button
            className={`pdnav-tab ${activeTab === "relaxation" ? "active" : ""}`}
            onClick={() => setActiveTab("relaxation")}
            type="button"
          >
            <span className="pdnav-icon"><FaSpa /></span>
            <div className="pdnav-text"><span className="pdnav-label">Relaxation</span></div>
          </button>

          <button
            className={`pdnav-tab ${activeTab === "restaurants" ? "active" : ""}`}
            onClick={() => setActiveTab("restaurants")}
            type="button"
          >
            <span className="pdnav-icon"><FaUtensils /></span>
            <div className="pdnav-text"><span className="pdnav-label">Restaurants</span></div>
          </button>

          <button
            className={`pdnav-tab ${activeTab === "car" ? "active" : ""}`}
            onClick={() => setActiveTab("car")}
            type="button"
          >
            <span className="pdnav-icon"><FaRoute /></span>
            <div className="pdnav-text"><span className="pdnav-label">Car Rental</span></div>
          </button>

          <button
            className={`pdnav-tab ${activeTab === "packages" ? "active" : ""}`}
            onClick={() => setActiveTab("packages")}
            type="button"
          >
            <span className="pdnav-icon"><FaBoxOpen /></span>
            <div className="pdnav-text"><span className="pdnav-label">Packages</span></div>
          </button>

          <button
            className={`pdnav-tab ${activeTab === "plan" ? "active" : ""}`}
            onClick={() => setActiveTab("plan")}
            type="button"
          >
            <span className="pdnav-icon">🧭</span>
            <div className="pdnav-text"><span className="pdnav-label">Plan your journey</span></div>
          </button>
        </div>

        {/* <div className="pdnav-right">
          <button className="pdnav-search" type="button">Search</button>
        </div> */}
      </div>

      {activeTab === "relaxation" && (
        <div className="pd-filter-bar">
          <button
            type="button"
            className={`pd-filter-chip ${activeFilter === "All" ? "active" : ""}`}
            onClick={() => setActiveFilter("All")}
          >
            All
          </button>

          {RELAXATION_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              className={`pd-filter-chip ${activeFilter === filter ? "active" : ""}`}
              onClick={() => setActiveFilter(filter)}
            >
              {filter}
            </button>
          ))}
        </div>
      )}

      <div className="pd-cards-grid">
        {activeTab === "plan" ? (
          <PlanYourJourney cityKey={cityKey} />
        ) : activeTab === "packages" ? (
          <Package cityKey={cityKey} />
        ) : activeTab === "car" ? (
          <CarRental cityKey={cityKey} />
        ) : cards.length === 0 ? (
          <div className="pd-empty" style={{ padding: 28 }}>
            <h3>No matching stays</h3>
            <p>
              There are no <b>{activeTab}</b> results for <b>{cityKey}</b>
              {activeTab === "relaxation" && activeFilter !== "All" ? (
                <> with the <b>{activeFilter}</b> filter.</>
              ) : (
                <> right now.</>
              )}
            </p>
          </div>
        ) : (
          cards.map((item) => (
            <PlaceCard
              key={item.id ?? item.title ?? item.name}
              place={item}
              variant="detail-plain"
              onClick={openPlaceOverview}
              onViewDetails={openPlaceOverview}
              onMapClick={openPlaceLocation}
            />
          ))
        )}

        {showMapModal && selectedPlace && (
          <div
            className="pd-modal-overlay"
            onClick={closePlaceModal}
            role="dialog"
            aria-modal="true"
          >
            <div className="pd-modal" onClick={(e) => e.stopPropagation()}>
              <div className="pd-modal-header">
                <h3 className="pd-modal-title">{selectedPlace.title || selectedPlace.name}</h3>
                <button
                  className="pd-modal-close"
                  onClick={closePlaceModal}
                  type="button"
                >
                  ✕
                </button>
              </div>

              <div className="pd-modal-tabs">
                <button
                  type="button"
                  className={`pd-modal-tab-btn ${modalSection === "overview" ? "active" : ""}`}
                  onClick={() => setModalSection("overview")}
                >
                  <FaRegFileAlt />
                  <span>Overview</span>
                </button>

                <button
                  type="button"
                  className={`pd-modal-tab-btn ${modalSection === "location" ? "active" : ""}`}
                  onClick={() => setModalSection("location")}
                >
                  <FaMapMarkedAlt />
                  <span>Location</span>
                </button>
              </div>

              <div className="pd-modal-body">
                <div className="pd-modal-map">
                  <iframe
                    title="map"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://www.google.com/maps?q=${encodeURIComponent(
                      `${selectedPlace.title || selectedPlace.name || ""} ${cityKey}`
                    )}&output=embed`}
                  />
                </div>

                <div className="pd-modal-about">
                  {modalSection === "overview" ? (
                    <>
<h4>About</h4>
<p>{selectedPlace.description || "No description available yet."}</p>

{(activeTab === "restaurants" ||
  selectedPlace.category === "restaurants" ||
  Number(selectedPlace.rating || 0) > 0 ||
  selectedPlace.phone) && (
  <div className="hotel-top-meta">
    <span className="hotel-meta-chip">
      <FaStar />{" "}
      {Number(selectedPlace.rating || 0) > 0
        ? Number(selectedPlace.rating).toFixed(1)
        : "New"}
    </span>

    {selectedPlace.phone && (
      <span className="hotel-meta-chip">
        <FaPhoneAlt /> {selectedPlace.phone}
      </span>
    )}
  </div>
)}

{selectedPlace.category === "relaxation" &&
  Array.isArray(selectedPlace.amenities) &&
  selectedPlace.amenities.length > 0 && (
    <div className="pd-amenities-block">
      <h4>Hotel amenities</h4>
      <div className="pd-amenities-grid">
        {selectedPlace.amenities.map((item, index) => (
          <div key={`${item}-${index}`} className="pd-amenity-row">
            <span className="pd-amenity-icon">{getAmenityIcon(item)}</span>
            <span className="pd-amenity-text">{item}</span>
          </div>
        ))}
      </div>
    </div>
  )}

                      {selectedPlace.category === "relaxation" && (
                        <div className="hotel-extra-box">
                          <div className="hotel-top-meta">
                            <span className="hotel-meta-chip">
                              <FaStar />{" "}
                              {Number(selectedPlace.rating || 0) > 0
                                ? Number(selectedPlace.rating).toFixed(1)
                                : "New"}
                            </span>

                            {selectedPlace.phone && (
                              <span className="hotel-meta-chip">
                                <FaPhoneAlt /> {selectedPlace.phone}
                              </span>
                            )}
                          </div>

                          <div className="room-types-block">
                            <h4>Available room types</h4>

                            {Array.isArray(selectedPlace.room_types) &&
                            selectedPlace.room_types.length > 0 ? (
                              <div className="room-type-list">
                                {selectedPlace.room_types.map((room) => {
                                  const capacity = Number(room.capacity || 1);

                                  return (
                                    <div className="room-type-row" key={room.id || room.name}>
                                      <div>
                                        <div className="room-type-name">{room.name}</div>
                                        <div className="room-type-sub">
                                          <FaUsers />
                                          {capacity} guest{capacity > 1 ? "s" : ""}
                                        </div>
                                      </div>

                                      <div className="room-type-price">
                                        {formatMMK(room.price_mmk)} MMK / night
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="room-empty">No room types added yet.</p>
                            )}
                          </div>
                        </div>
                      )}

                      <a
                        className="pd-open-maps"
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          `${selectedPlace.title || selectedPlace.name || ""} ${cityKey}`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open in Google Maps →
                      </a>
                    </>
                  ) : (
                    <>
                      <h4>Location</h4>
                      <p>
                        Explore the location of <b>{selectedPlace.title || selectedPlace.name}</b> in{" "}
                        <b>{cityKey}</b>.
                      </p>

                      {selectedPlace.phone && (
                        <div className="hotel-top-meta">
                          <span className="hotel-meta-chip">
                            <FaPhoneAlt /> {selectedPlace.phone}
                          </span>
                        </div>
                      )}

                      <a
                        className="pd-open-maps"
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          `${selectedPlace.title || selectedPlace.name || ""} ${cityKey}`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open in Google Maps →
                      </a>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
};

export default PlaceDetail;