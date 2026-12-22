import React from "react";
import {
  FaMapMarkerAlt,
  FaStar,
  FaPhoneAlt,
  FaWifi,
  FaCoffee,
  FaSwimmer,
  FaSnowflake,
  FaChild,
  FaUtensils,
  FaDumbbell,
  FaSmokingBan,
  FaCheckCircle,
} from "react-icons/fa";
import "../pages/PlaceDetail.css";

const formatMMK = (value) => {
  const n = Number(value || 0);
  if (Number.isNaN(n)) return value;
  return new Intl.NumberFormat("en-US").format(n);
};

const getStartingPrice = (place) => {
  const roomTypes = Array.isArray(place?.room_types) ? place.room_types : [];
  if (roomTypes.length > 0) {
    const prices = roomTypes
      .map((r) => Number(r.price_mmk || 0))
      .filter((v) => !Number.isNaN(v) && v > 0);

    if (prices.length > 0) return Math.min(...prices);
  }

  return Number(place?.price_mmk || 0);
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

const PlaceCard = ({
  place = {},
  variant = "destination",
  onClick,
  onMapClick,
  onViewDetails,
}) => {
  const title = place.name || place.title || "Untitled";
  const description = place.description || "";
  const image = place.image || "";
  const rating = Number(place.rating || 0);
  const phone = place.phone || "";
  const startingPrice = getStartingPrice(place);
  const amenities = Array.isArray(place.amenities) ? place.amenities.slice(0, 6) : [];

  const isRelaxation = place.category === "relaxation";
  const showMeta =
    place.category === "relaxation" ||
    place.category === "restaurants" ||
    rating > 0 ||
    !!phone;

  if (variant === "detail-plain") {
    return (
      <div
        className="place-card detail-plain is-clickable"
        role="button"
        tabIndex={0}
        onClick={() => onClick?.(place)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick?.(place);
          }
        }}
        aria-label={`Open details for ${title}`}
      >
        <div className="place-image plain">
          <div className="place-image-inner">
            {image ? (
              <img src={image} alt={title} />
            ) : (
              <div className="place-image-fallback" />
            )}

            <button
              type="button"
              className="image-action"
              onClick={(e) => {
                e.stopPropagation();
                onMapClick?.(place);
              }}
              aria-label={`Open location for ${title}`}
              title="View location"
            >
              <FaMapMarkerAlt />
            </button>
          </div>
        </div>

        <div className="place-content plain">
          <div className="place-title plain">{title}</div>

          {showMeta && (
            <>
              <div className="place-meta-row">
                <span className="place-meta-chip">
                  <FaStar /> {rating > 0 ? rating.toFixed(1) : "New"}
                </span>

                {isRelaxation && startingPrice > 0 && (
                  <span className="place-price-text">
                    From {formatMMK(startingPrice)} MMK
                  </span>
                )}
              </div>

              {phone && (
                <div className="place-phone-line">
                  <FaPhoneAlt />
                  <span>{phone}</span>
                </div>
              )}

              {isRelaxation && amenities.length > 0 && (
                <div className="place-amenities-grid">
                  {amenities.map((item, index) => (
                    <div key={`${item}-${index}`} className="place-amenity-row">
                      <span className="place-amenity-icon">{getAmenityIcon(item)}</span>
                      <span className="place-amenity-text">{item}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          <p className="place-desc plain">{description}</p>

          <div className="place-card-actions">
            <button
              type="button"
              className="place-detail-btn"
              onClick={(e) => {
                e.stopPropagation();
                (onViewDetails || onClick)?.(place);
              }}
            >
              View details
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "detail") {
    return (
      <div
        className="place-card detail"
        role={onClick ? "button" : undefined}
        onClick={() => onClick?.(place)}
      >
        <div className="place-image">
          {image ? (
            <img src={image} alt={title} />
          ) : (
            <div style={{ width: "100%", height: "100%", background: "#eee" }} />
          )}
          <div className="image-action" />
        </div>

        <div className="place-content">
          <div className="place-title">{title}</div>
          <p className="place-desc">{description}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="place-card destination"
      onClick={() => onClick?.(place)}
      role={onClick ? "button" : undefined}
    >
      <div className="place-image" style={{ height: 180 }}>
        {image ? (
          <img src={image} alt={title} />
        ) : (
          <div style={{ width: "100%", height: "100%", background: "#eee" }} />
        )}
        <div className="image-gradient" />
        <div className="title-overlay">{title}</div>
      </div>
    </div>
  );
};

export default PlaceCard;