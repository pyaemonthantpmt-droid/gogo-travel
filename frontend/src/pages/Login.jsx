import React, { useState } from "react";
import "../App.css";
import { FaGoogle, FaFacebookF } from "react-icons/fa";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import Footer from "../components/Footer";
const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email.trim(), password);

      const fromState = location.state?.from;
      const fromStorage = localStorage.getItem("redirectAfterLogin");
      if (fromStorage) localStorage.removeItem("redirectAfterLogin");

      navigate(fromState || fromStorage || "/");
    } catch (err) {
      const msg = err?.detail || (typeof err === "string" ? err : JSON.stringify(err));
      setError(msg || "Login failed. Check credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2>Welcome</h2>

        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
          />

          <button className="login-btn" type="submit" disabled={loading}>
            {loading ? "Logging in…" : "LOGIN"}
          </button>
        </form>

        {error && (
          <div className="login-error" style={{ color: "crimson", marginTop: 12 }}>
            {error}
          </div>
        )}

        <div className="login-links" style={{ marginTop: 12 }}>
          <span className="link">Forgot Password ?</span>
          <Link to="/register" className="link" style={{ marginLeft: 12 }}>
            Sign Up
          </Link>
        </div>

        <div className="divider">
          <span>OR LOGIN WITH</span>
        </div>

        <div className="social-login">
          <button type="button" className="social google" title="Login with Google" onClick={() => alert("Not implemented")}>
            <FaGoogle />
          </button>
          <button type="button" className="social facebook" title="Login with Facebook" onClick={() => alert("Not implemented")}>
            <FaFacebookF />
          </button>
        </div>
      </div>
     
    </div>

        
  );
};

export default Login;
