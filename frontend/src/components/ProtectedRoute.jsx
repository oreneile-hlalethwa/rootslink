import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// Only lets logged-in users with the right role through.
// A visitor trying to open a host page is sent to their own home, and the other way round.
export default function ProtectedRoute({ role, children }) {
  const { session, role: userRole, loading } = useAuth();

  if (loading) return null;
  if (!session) return <Navigate to={`/login?role=${role}`} replace />;
  if (role && userRole && userRole !== role) {
    return <Navigate to={`/${userRole}/home`} replace />;
  }
  return children;
}