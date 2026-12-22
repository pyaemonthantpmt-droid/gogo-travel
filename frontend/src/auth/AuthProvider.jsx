import React, { createContext, useContext, useEffect, useState } from "react";

const AuthContext = createContext();
export function useAuth() { return useContext(AuthContext); }

const API_TOKEN = "/api/token/";
const API_REFRESH = "/api/token/refresh/";
const API_PROFILE = "/api/profile/";

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const getAccess = () => localStorage.getItem("accessToken");
  const getRefresh = () => localStorage.getItem("refreshToken");

  const saveTokens = ({ access, refresh }) => {
    if (access) localStorage.setItem("accessToken", access);
    if (refresh) localStorage.setItem("refreshToken", refresh);
  };
  const clearTokens = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
  };

  const refreshAccess = async () => {
    const refresh = getRefresh();
    if (!refresh) return false;
    try {
      const r = await postJSON(API_REFRESH, { refresh });
      if (!r.ok) {
        clearTokens();
        return false;
      }
      if (r.data && r.data.access) {
        localStorage.setItem("accessToken", r.data.access);
        return true;
      }
    } catch (e) {
      clearTokens();
      return false;
    }
    return false;
  };

  const loadProfile = async () => {
    let access = getAccess();
    if (!access) {
      const ok = await refreshAccess();
      if (!ok) {
        setUser(null);
        return;
      }
      access = getAccess();
    }
    try {
      const res = await fetch(API_PROFILE, { headers: { Authorization: `Bearer ${access}` } });
      if (!res.ok) {
        const ok2 = await refreshAccess();
        if (!ok2) {
          setUser(null);
          return;
        }
        const access2 = getAccess();
        const res2 = await fetch(API_PROFILE, { headers: { Authorization: `Bearer ${access2}` } });
        if (!res2.ok) {
          setUser(null);
          return;
        }
        const data2 = await res2.json();
        setUser(data2);
        return;
      }
      const data = await res.json();
      setUser(data);
    } catch (err) {
      setUser(null);
    }
  };

  useEffect(() => {
    (async () => {
      await loadProfile();
      setReady(true);
    })();
    const t = setInterval(() => { refreshAccess().catch(()=>{}); }, 4 * 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const login = async (email, password) => {
    const res = await postJSON(API_TOKEN, { username: email, password });
    if (!res.ok) throw res.data || { detail: "Login failed" };
    saveTokens({ access: res.data.access, refresh: res.data.refresh });
    await loadProfile();
  };

  const register = async ({ email, password, first_name = "", last_name = "" }) => {
    const res = await fetch("/api/register/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, first_name, last_name }),
    });
    const data = await res.json().catch(()=>null);
    if (!res.ok) throw data || { detail: "Registration failed" };
    // auto-login
    await login(email, password);
  };

  const logout = () => {
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout, refreshAccess }}>
      {children}
    </AuthContext.Provider>
  );
}