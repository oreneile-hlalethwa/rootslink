import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import BottomNav from "../components/BottomNav.jsx";
import PostCard from "../components/PostCard.jsx";
import { api } from "../lib/api.js";
import { useAuth } from "../context/AuthContext.jsx";

// One post on its own page: opened from a shared link, the inbox or a host's profile grid
export default function PostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { role } = useAuth();
  const [post, setPost] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setPost(null);
    api(`/posts/${id}`)
      .then(setPost)
      .catch((err) => setError(err.message));
  }, [id]);

  return (
    <div className="screen">
      <PageHeader title="Post" onBack={() => navigate(-1)} />
      <main className="screen-body">
        {error && <div className="empty-state">{error}</div>}
        {!post && !error && <div className="empty-state">Loading...</div>}
        {post && <PostCard post={post} onDeleted={() => navigate(-1)} />}
      </main>
      <BottomNav role={role || "visitor"} />
    </div>
  );
}