// Fetch wrapper that retries once after refreshing the access token on 401.

const API_BASE = "http://127.0.0.1:8000"; // ✅ Django backend base URL

export default async function fetchWithAuth(input, init = {}) {
  // ✅ If input is like "/api/reviews/", convert to full URL.
  const url = typeof input === "string" && input.startsWith("/")
    ? `${API_BASE}${input}`
    : input;

  const access = localStorage.getItem("accessToken");
  const headers = {
    ...(init.headers || {}),
    ...(access ? { Authorization: `Bearer ${access}` } : {}),
  };

  let res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    try {
      const refresh = localStorage.getItem("refreshToken");
      if (!refresh) throw new Error("no refresh token");

      // ✅ refresh must also hit backend (8000)
      const r = await fetch(`${API_BASE}/api/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });

      if (!r.ok) throw new Error("refresh failed");
      const rdata = await r.json();

      if (rdata.access) {
        localStorage.setItem("accessToken", rdata.access);
        const retryHeaders = {
          ...(init.headers || {}),
          Authorization: `Bearer ${rdata.access}`,
        };
        res = await fetch(url, { ...init, headers: retryHeaders });
      }
    } catch (e) {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      throw e;
    }
  }

  return res;
}