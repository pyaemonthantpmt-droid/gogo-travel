


import React, { useState } from "react";
import "../App.css";
import { Link, useNavigate } from "react-router-dom";

const Register = () => {
  const navigate = useNavigate();

  const [first_name, setFirstName] = useState("");
  const [last_name, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [errors, setErrors] = useState({
    email: "",
    first_name: "",
    last_name: "",
    password: "",
  });

  const [touched, setTouched] = useState({
    email: false,
    first_name: false,
    last_name: false,
    password: false,
  });

  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const nameRegex = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;

  const validateField = (name, value) => {
    const trimmed = value.trim();

    switch (name) {
      case "email":
        if (!trimmed) return "Please enter your email.";
        if (!emailRegex.test(trimmed)) return "Please enter a valid email.";
        return "";

      case "first_name":
        if (!trimmed) return "Please enter your first name.";
        if (trimmed.length < 2) return "First name must be at least 2 characters.";
        if (!nameRegex.test(trimmed)) return "First name can contain letters only.";
        return "";

      case "last_name":
        if (!trimmed) return "Please enter your last name.";
        if (trimmed.length < 2) return "Last name must be at least 2 characters.";
        if (!nameRegex.test(trimmed)) return "Last name can contain letters only.";
        return "";

      case "password":
        if (!value) return "Please enter your password.";
        if (value.length < 8) return "Password must be at least 8 characters.";
        if (!/[A-Z]/.test(value)) return "Password must include at least one uppercase letter.";
        if (!/[a-z]/.test(value)) return "Password must include at least one lowercase letter.";
        if (!/[0-9]/.test(value)) return "Password must include at least one number.";
        if (!/[!@#$%^&*(),.?":{}|<>]/.test(value)) {
          return "Password must include at least one special character.";
        }
        return "";

      default:
        return "";
    }
  };

  const handleChange = (field, value) => {
    setServerError("");

    if (field === "email") setEmail(value);
    if (field === "first_name") setFirstName(value);
    if (field === "last_name") setLastName(value);
    if (field === "password") setPassword(value);

    setErrors((prev) => ({
      ...prev,
      [field]: validateField(field, value),
    }));
  };

  const handleBlur = (field, value) => {
    setTouched((prev) => ({
      ...prev,
      [field]: true,
    }));

    setErrors((prev) => ({
      ...prev,
      [field]: validateField(field, value),
    }));
  };

  const validateAll = () => {
    const newErrors = {
      email: validateField("email", email),
      first_name: validateField("first_name", first_name),
      last_name: validateField("last_name", last_name),
      password: validateField("password", password),
    };

    setErrors(newErrors);
    setTouched({
      email: true,
      first_name: true,
      last_name: true,
      password: true,
    });

    return !Object.values(newErrors).some((msg) => msg);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    if (!validateAll()) return;

    setLoading(true);

    try {
      const res = await fetch("/api/register/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: first_name.trim(),
          last_name: last_name.trim(),
          email: email.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg =
          data?.detail ||
          data?.message ||
          Object.values(data || {}).flat()?.[0] ||
          "Sign up failed.";
        throw new Error(msg);
      }

      navigate("/login");
    } catch (err) {
      setServerError(err?.message || "Sign up failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card register-card">
        <h2>Sign up</h2>
        <p className="register-subtitle">Create your GoGo Travel account.</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => handleChange("email", e.target.value)}
              onBlur={(e) => handleBlur("email", e.target.value)}
              autoComplete="email"
              className={touched.email && errors.email ? "input-error" : ""}
            />
            {touched.email && errors.email && (
              <div className="field-error">{errors.email}</div>
            )}
          </div>

          <div className="field-group">
            <input
              type="text"
              placeholder="First name"
              value={first_name}
              onChange={(e) => handleChange("first_name", e.target.value)}
              onBlur={(e) => handleBlur("first_name", e.target.value)}
              autoComplete="given-name"
              className={touched.first_name && errors.first_name ? "input-error" : ""}
            />
            {touched.first_name && errors.first_name && (
              <div className="field-error">{errors.first_name}</div>
            )}
          </div>

          <div className="field-group">
            <input
              type="text"
              placeholder="Last name"
              value={last_name}
              onChange={(e) => handleChange("last_name", e.target.value)}
              onBlur={(e) => handleBlur("last_name", e.target.value)}
              autoComplete="family-name"
              className={touched.last_name && errors.last_name ? "input-error" : ""}
            />
            {touched.last_name && errors.last_name && (
              <div className="field-error">{errors.last_name}</div>
            )}
          </div>

          <div className="field-group">
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => handleChange("password", e.target.value)}
              onBlur={(e) => handleBlur("password", e.target.value)}
              autoComplete="new-password"
              className={touched.password && errors.password ? "input-error" : ""}
            />
            {touched.password && errors.password && (
              <div className="field-error">{errors.password}</div>
            )}
          </div>

          {serverError && <div className="field-error server-error">{serverError}</div>}

          <button className="login-btn" type="submit" disabled={loading}>
            {loading ? "Creating..." : "CREATE ACCOUNT"}
          </button>
        </form>

        <div className="login-links" style={{ marginTop: 14 }}>
          <span>Already have an account?</span>
          <Link to="/login" className="link" style={{ marginLeft: 10 }}>
            Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;