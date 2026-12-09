import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { api } from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null); // from the backend: GET /me
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Restore the session saved in the browser, if any
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    // Keep the session up to date on log in, log out and token refresh
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;

  const refreshProfile = useCallback(async () => {
    try {
      setProfile(await api("/me"));
    } catch (error) {
      // The app still works from the login details if the backend is not running
      console.error("Could not load profile from the backend:", error.message);
    }
  }, []);

  // Load the profile whenever a different user logs in; clear it on log out
  useEffect(() => {
    if (userId) refreshProfile();
    else setProfile(null);
  }, [userId, refreshProfile]);

  const meta = session?.user?.user_metadata ?? {};
  const fullName = profile?.full_name || meta.full_name || "";

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    refreshProfile,
    loading,
    role: profile?.role || meta.role || null, // "visitor" or "host"
    fullName,
    firstName: fullName.split(" ")[0],
    signOut: () => supabase.auth.signOut(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}