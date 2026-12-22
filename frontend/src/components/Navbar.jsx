import React, { useEffect, useRef, useState } from "react";
import logo from "../assets/logo.png";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import "./Navbar.css";

const NAV_LINKS = [
  { name: "Home", path: "/" },
  { name: "About", path: "/about" },
  { name: "Destination", path: "/destinations" },
];

const LANGUAGES = ["English", "Myanmar", "Spanish"];

export default function Navbar() {
  const [langOpen, setLangOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const dropRef = useRef(null);
  const userRef = useRef(null);
  const navigate = useNavigate();
  const [currentLang, setCurrentLang] = useState(LANGUAGES[0]);

  const { user, logout } = useAuth();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) {
        setLangOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const onNavClick = (path) => {
    navigate(path);
  };

  const initials =
    `${user?.first_name?.[0] || ""}${user?.last_name?.[0] || ""}`.trim() ||
    `${user?.email?.[0] || "U"}`.toUpperCase();

  return (
    <header className="navWrap">
      <nav className="navPill">
        <div
          className="brand"
          onClick={() => navigate("/")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter") navigate("/");
          }}
        >
          <img src={logo} alt="GoGo Travel Logo" className="brandImage" />
          <div className="brandText">
            <span className="brandName">GoGo</span>
            <span className="brandSub">Travel Agency</span>
          </div>
        </div>

        <ul className="navLinks">
          {NAV_LINKS.map((link) => (
            <li
              key={link.name}
              onClick={() => onNavClick(link.path)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") onNavClick(link.path);
              }}
            >
              {link.name}
            </li>
          ))}

          {!user && (
            <>
              <li
                onClick={() => onNavClick("/login")}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onNavClick("/login");
                }}
              >
                Login
              </li>
              <li
                onClick={() => onNavClick("/register")}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onNavClick("/register");
                }}
              >
                Sign up
              </li>
            </>
          )}
        </ul>

        <div className="navRight">
          {user && (
            <div className="userMenuWrap" ref={userRef}>
              <button
                className="userMenuBtn"
                onClick={() => setUserOpen((prev) => !prev)}
                aria-haspopup="true"
                aria-expanded={userOpen}
                title="Account"
              >
                <span className="userAvatar">{initials}</span>
              </button>

              {userOpen && (
                <div className="userMenu">
                  <div className="userMenuHeader">
                    <div className="userMenuName">
                      {user.first_name || user.last_name
                        ? `${user.first_name || ""} ${user.last_name || ""}`.trim()
                        : "User"}
                    </div>
                    <div className="userMenuEmail">{user.email}</div>
                  </div>

                  <button
                    className="userMenuItem"
                    onClick={() => {
                      setUserOpen(false);
                      navigate("/profile");
                    }}
                  >
                    Profile
                  </button>

                  <button
                    className="userMenuItem"
                    onClick={() => {
                      setUserOpen(false);
                      navigate("/profile?tab=bookings");
                    }}
                  >
                    My Bookings
                  </button>

                  <button
                    className="userMenuItem danger"
                    onClick={() => {
                      setUserOpen(false);
                      logout();
                      navigate("/");
                    }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="lang" ref={dropRef}>
            <button
              className="langBtn"
              onClick={() => setLangOpen((prev) => !prev)}
              aria-haspopup="true"
              aria-expanded={langOpen}
            >
              {currentLang}
            </button>

            {langOpen && (
              <div className="langMenu">
                {LANGUAGES.filter((lang) => lang !== currentLang).map((lang) => (
                  <button
                    key={lang}
                    className="langItem"
                    onClick={() => {
                      setCurrentLang(lang);
                      setLangOpen(false);
                    }}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
