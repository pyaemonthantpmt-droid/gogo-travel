import React, { useEffect, useMemo, useState } from "react";
import fetchWithAuth from "../utils/fetchWithAuth";
import ReviewCard from "../components/ReviewCard";
import ReviewForm from "../components/ReviewForm";
import "./Review.css";

const ITEMS_PER_PAGE = 3;

const Review = () => {
  const [page, setPage] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuth("/api/reviews/");
      const data = await res.json();

// ✅ handle both: [ ... ]  OR  { results: [ ... ] }
const list = Array.isArray(data) ? data : (data.results || []);

// ✅ global = no place and no tour (covers null/undefined/"")
const global = list.filter((r) => !r.place && !r.tour);

      setReviews(global);
      setPage(0);
    } catch (e) {
      console.error(e);
      setReviews([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, []);

  // convert backend review -> your card shape
  const cardItems = useMemo(() => {
    return reviews.map((r) => ({
      id: r.id,
      text: r.comment,
      name: r.user || "Anonymous",
      email: "",      // backend doesn’t send email in your serializer
      avatar: null,   // optional
      rating: r.rating,
      created_at: r.created_at,
    }));
  }, [reviews]);

  const totalPages = Math.max(1, Math.ceil(cardItems.length / ITEMS_PER_PAGE));

  const pages = useMemo(() => {
    const arr = [];
    for (let i = 0; i < totalPages; i++) {
      arr.push(cardItems.slice(i * ITEMS_PER_PAGE, i * ITEMS_PER_PAGE + ITEMS_PER_PAGE));
    }
    return arr;
  }, [cardItems, totalPages]);

  const nextPage = () => setPage((p) => Math.min(totalPages - 1, p + 1));
  const prevPage = () => setPage((p) => Math.max(0, p - 1));

  return (
    <section className="review-section">
      <h2 className="review-heading">WHAT OUR FANS SAY ABOUT US</h2>

      {/* Pretty Cards */}
      <div className="review-grid-wrap">
        <div className="review-grid">
          {loading && <div style={{ padding: 16 }}>Loading reviews...</div>}

          {!loading && pages[page]?.length > 0 && (
            pages[page]
  .filter(Boolean)
  .map((item) => <ReviewCard key={item.id} item={item} />)
          )}

          {!loading && pages[page]?.length === 0 && (
            <div style={{ padding: 16 }}>No reviews yet. Be the first!</div>
          )}
        </div>
      </div>

      {/* dots + arrows */}
      <div className="review-controls">
        <div className="review-dots">
          {Array.from({ length: totalPages }).map((_, i) => (
            <button
              key={i}
              className={`dot ${page === i ? "active" : ""}`}
              onClick={() => setPage(i)}
              aria-label={`Go to page ${i + 1}`}
            />
          ))}
        </div>

        <div className="review-arrows">
          <button className="arrow-btn" onClick={prevPage} aria-label="Previous">‹</button>
          <button className="arrow-btn" onClick={nextPage} aria-label="Next">›</button>
        </div>
      </div>

      {/* ✅ Lower section: list + form (like your 3rd image) */}
      <div className="rf-lower">
       
      

        <hr className="rf-sep" />

        <ReviewForm onCreated={loadReviews} />
      </div>
    </section>
  );
};

export default Review;