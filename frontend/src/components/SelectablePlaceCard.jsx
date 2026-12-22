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

export default function SelectablePlaceCard({
  place,
  selected,
  onToggle,
  onCancel,
  onNearby,
  nearbyActive,
  primaryLabel,
  selectedLabel = "Selected",
  variant = "default",
}) {
  const buttonText = selected ? selectedLabel : (primaryLabel || "Click");

  const title = place?.name || place?.title || "Untitled";
  const description = place?.description || "";
  const image = place?.image || "";

  if (variant !== "relaxation") {
    return (
      <div className={`pyj-placeCard ${selected ? "isSelected" : ""}`}>
        <div className="pyj-placeImg">
          {image ? (
            <img src={image} alt={title} />
          ) : (
            <div className="pyj-placeFallback" />
          )}

          {onNearby && (
            <button
              type="button"
              className={`pyj-inlineNearBtn ${nearbyActive ? "isActive" : ""}`}
              onClick={onNearby}
              title="Show nearby places"
            >
              <FaMapMarkerAlt />
              <span>{nearbyActive ? "Nearby" : "Near"}</span>
            </button>
          )}
        </div>

        <div className="pyj-placeBody">
          <div className="pyj-placeTitle">{title}</div>

          <div className="pyj-placeLoc">
            <span className="pyj-pin">📍</span>
            <span>{place.city_key ? `${place.city_key}, Myanmar` : "Myanmar"}</span>
          </div>

          <p className="pyj-placeDesc">{description}</p>

          <div className="pyj-placeActions pyj-placeActionsDefault">
            <button
              type="button"
              className={`pyj-btn ${selected ? "isSelected" : ""}`}
              onClick={onToggle}
            >
              {buttonText}
            </button>

            <button
              type="button"
              className="pyj-btn pyj-btnGhost"
              onClick={onCancel}
              disabled={!selected}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  const rating = Number(place?.rating || 0);
  const phone = place?.phone || "";
  const startingPrice = getStartingPrice(place);
  const amenities = Array.isArray(place?.amenities) ? place.amenities.slice(0, 6) : [];
  const locationText = place?.city_key ? `${place.city_key}, Myanmar` : "Myanmar";

  return (
    <div className={`pyj-placeCard pyj-placeCardRelax ${selected ? "isSelected" : ""}`}>
      <div className="pyj-placeImg pyj-placeImgRelax">
        {image ? (
          <img src={image} alt={title} />
        ) : (
          <div className="pyj-placeFallback" />
        )}

        <button
          type="button"
          className={`pyj-mapBtn ${nearbyActive ? "isActive" : ""}`}
          onClick={onNearby || (() => {})}
          title="Show nearby places"
          disabled={!onNearby}
        >
          <FaMapMarkerAlt />
        </button>
      </div>

      <div className="pyj-placeBody pyj-placeBodyRelax">
        <div className="pyj-placeTitle">{title}</div>

        <div className="pyj-placeMetaRow">
          <span className="pyj-ratingChip">
            <FaStar /> {rating > 0 ? rating.toFixed(1) : "New"}
          </span>

          {startingPrice > 0 && (
            <span className="pyj-priceText">
              From {formatMMK(startingPrice)} MMK
            </span>
          )}
        </div>

        {phone && (
          <div className="pyj-phoneLine">
            <FaPhoneAlt />
            <span>{phone}</span>
          </div>
        )}

        {amenities.length > 0 && (
          <div className="pyj-amenitiesGrid">
            {amenities.map((item, index) => (
              <div key={`${item}-${index}`} className="pyj-amenityRow">
                <span className="pyj-amenityIcon">{getAmenityIcon(item)}</span>
                <span className="pyj-amenityText">{item}</span>
              </div>
            ))}
          </div>
        )}

        <p className="pyj-placeDesc pyj-placeDescRelax">{description}</p>

        <div className="pyj-placeActions pyj-placeActionsRelax">
          <button
            type="button"
            className={`pyj-btn ${selected ? "isSelected" : ""}`}
            onClick={onToggle}
          >
            {buttonText}
          </button>

          <button
            type="button"
            className="pyj-btn pyj-btnGhost"
            onClick={onCancel}
            disabled={!selected}
          >
            Cancel
          </button>
        </div>

        <div className="pyj-placeLoc pyj-placeLocRelax">
          <span className="pyj-pin">
            <FaMapMarkerAlt />
          </span>
          <span>{locationText}</span>
        </div>
      </div>
    </div>
  );
}