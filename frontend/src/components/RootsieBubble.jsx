import { useNavigate } from "react-router-dom";
import { RootsieFace } from "./RootsieAvatar.jsx";

// Floating "Ask Rootsie" button for Explore and the host Home screen
export default function RootsieBubble({ label = "Ask Rootsie" }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="rootsie-bubble" onClick={() => navigate("/help")} aria-label="Ask Rootsie, the RootsLink helper">
      <span className="rootsie-bubble-label">{label}</span>
      <span className="rootsie-bubble-face">
        <RootsieFace size={52} />
      </span>
    </button>
  );
}