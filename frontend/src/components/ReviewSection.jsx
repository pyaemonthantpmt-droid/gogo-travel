import React, { useState } from "react";
import fetchWithAuth from "../utils/fetchWithAuth";
import "./ReviewForm.css";

const ReviewForm = ({ onCreated }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
          place: null, // ✅ global review
          tour: null,  // ✅ global review
        }),
      });

      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || "Failed to post review");
      }

      setComment("");
      setRating(5);
      onCreated?.();
    } catch (e2) {
      // If user not logged in, your backend permission IsAuthenticatedOrReadOnly will block POST
      setError("You need to login to post a review.");
      console.error(e2);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rf-form-wrap">
      <h4>Leave a review</h4>

      <form onSubmit={handleSubmit}>
        <label className="rf-label">
          Rating
          <select value={rating} onChange={(e) => setRating(e.target.value)}>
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