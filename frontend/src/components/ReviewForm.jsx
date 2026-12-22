import React, { useState } from "react";
import fetchWithAuth from "../utils/fetchWithAuth";
import "../pages/ReviewForm.css";
const ReviewForm = ({ onCreated }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!comment.trim()) {
      setError("Please write a comment.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetchWithAuth("/api/reviews/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
body: JSON.stringify({
  rating: Number(rating),
  comment: comment.trim(),
        }),
      });

      if (!res.ok) {
        // show helpful error
        const msg = await res.text();
        throw new Error(msg || "Failed to post review");
      }

      setComment("");
      setRating(5);
      onCreated?.(); // refresh list
    } catch (err) {
      console.error(err);
      setError("Login required (or posting failed). Please login and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rf-form-wrap">
      <h4 className="rf-form-title">Leave a review</h4>

      <form onSubmit={handleSubmit} className="rf-form">
        <label className="rf-label">
          Rating
          <select
            className="rf-select"
            value={rating}
            onChange={(e) => setRating(e.target.value)}
          >
            <option value="5">5 - Excellent</option>
            <option value="4">4 - Good</option>
            <option value="3">3 - Okay</option>
            <option value="2">2 - Bad</option>
            <option value="1">1 - Terrible</option>
          </select>
        </label>

        <label className="rf-label">
          Comment
          <textarea
            className="rf-textarea"
            rows="4"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write your review..."
          />
        </label>

        {error && <div className="rf-error">{error}</div>}

        <div className="rf-actions">
          <button className="rf-submit" type="submit" disabled={submitting}>
            {submitting ? "Posting..." : "Post Review"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ReviewForm;