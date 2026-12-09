import { supabase } from "./supabase.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

// Calls the FastAPI backend with the logged-in user's token attached.
// Usage: const me = await api("/me");  or  await api("/me", { method: "PUT", body: { phone } })
export async function api(path, { method = "GET", body } = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const err = await response.json();
      if (err.detail) message = typeof err.detail === "string" ? err.detail : message;
    } catch {
      // response had no JSON body
    }
    throw new Error(message);
  }

  return response.status === 204 ? null : response.json();
}