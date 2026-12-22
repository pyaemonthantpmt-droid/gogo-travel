import React from "react";
import "../pages/Review.css";

/* ---------- helpers ---------- */

const getInitials = (name = "") => {
  const clean = String(name).trim();
  if (!clean) return "U";
  const parts = clean.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || "U";
  const second = parts[1]?.[0] || "";
  return (first + second).toUpperCase();
};

const formatDate = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString();
};

/* ---------- Stars component ---------- */

const Stars = ({ value = 0 }) => {
  const rating = Math.max(0, Math.min(5, Number(value)));

  return (
    <span className="stars" aria-label={`Rating ${rating} out of 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i}>{i < rating ? "★" : "☆"}</span>
      ))}
    </span>
  );
};

/* ---------- Review Card ---------- */

const ReviewCard = ({ item = {} }) => {
  const name =
    item.name ||
    item.user ||
    item.user_name ||
    item.username ||
    "Anonymous";

  const comment =
    item.comment ||
    item.text ||
    item.body ||
    "";

  const rating =
    Number(item.rating ?? item.stars ?? 0);

  const created =
    item.created_at ||
    item.createdAt ||
    item.created ||
    "";

  const avatar = item.avatar || null;
  const initials = getInitials(name);

  return (
    <div className="rcard">
      {/* Avatar */}
      <div className="rcard-avatar-wrap">
        {avatar ? (
          <img
            src={avatar}
            alt={name}
            className="rcard-avatar rcard-avatar--img"
          />
        ) : (
          <div
            className="rcard-avatar rcard-avatar--initials"
            aria-label={name}
          >
            {initials}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="rcard-body">
        <div className="rcard-top">
          <div className="rcard-name">{name}</div>

          <div className="rcard-right">
            <Stars value={rating} />
            <span className="rcard-rating-num">{rating}/5</span>
          </div>
        </div>

        <p className="rcard-text">{comment}</p>

        <div className="rcard-bottom">
          <span className="rcard-time">
            {formatDate(created)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ReviewCard;
