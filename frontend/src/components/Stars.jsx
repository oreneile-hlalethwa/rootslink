import { Star } from "lucide-react";

// Read-only stars, for example 4.5 shows 4 full stars and a half
export function Stars({ value = 0, size = 14 }) {
  return (
    <span className="stars" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - n + 1));
        return (
          <span key={n} className="star-wrap" style={{ width: size, height: size }}>
            <Star size={size} className="star-empty" />
            <span className="star-fill" style={{ width: `${fill * 100}%` }}>
              <Star size={size} fill="currentColor" />
            </span>
          </span>
        );
      })}
    </span>
  );
}

// "4.5 (12)" or "New", for cards and lists
export function RatingBadge({ rating, count, size = 14 }) {
  return (
    <span className="rating">
      <Star size={size} fill="#E0A526" color="#E0A526" />
      {rating ? (
        <>
          {rating.toFixed(1)}
          <span className="rating-count">({count})</span>
        </>
      ) : (
        "New"
      )}
    </span>
  );
}

const LABELS = ["", "Poor", "Okay", "Good", "Great", "Amazing"];

// Tap to choose 1 to 5 stars
export function StarPicker({ value, onChange }) {
  return (
    <div className="star-picker">
      <div role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => onChange(n)}>
            <Star size={36} fill={n <= value ? "#E0A526" : "none"} color={n <= value ? "#E0A526" : "#C9C2B8"} />
          </button>
        ))}
      </div>
      <span>{value ? LABELS[value] : "Tap a star"}</span>
    </div>
  );
}