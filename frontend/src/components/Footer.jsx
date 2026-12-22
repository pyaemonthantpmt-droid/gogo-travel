import React from "react";
import "./Footer.css";
import logo from "../assets/logo.png";
import { FaYoutube, FaTwitter, FaFacebookF, FaInstagram } from "react-icons/fa";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="footerWrap">
      <div className="footerInner">

        {/* Brand */}
        <div className="footerBrand">
          <div className="footerLogoRow">
            <img src={logo} alt="GoGo logo" className="footerLogoImg" />

            <div className="footerLogoText">
              <div className="footerLogo">GoGo</div>
              <div className="footerLogoSub">Travel Agency</div>
            </div>
          </div>

          <p className="footerDesc">
            Explore Myanmar&apos;s timeless beauty through journeys shaped by culture,
            tradition, and warm local hospitality.
          </p>

          <div className="footerSocial">
            <a href="#" className="socialIcon"><FaYoutube /></a>
            <a href="#" className="socialIcon"><FaTwitter /></a>
            <a href="#" className="socialIcon"><FaFacebookF /></a>
            <a href="#" className="socialIcon"><FaInstagram /></a>
          </div>
        </div>

        {/* Discover */}
        <div className="footerCol">
          <h4 className="footerTitle">Discover</h4>
          <Link to="/" className="footerLink">Home</Link>
          <Link to="/about" className="footerLink">About</Link>
          <Link to="/destinations" className="footerLink">Destinations</Link>
        </div>

        {/* Quick Links */}
        <div className="footerCol">
          <h4 className="footerTitle">Quick Links</h4>
          <Link to="/login" className="footerLink">Login</Link>
          <Link to="/register" className="footerLink">Sign Up</Link>
        </div>

        {/* Contact */}
        <div className="footerCol">
          <h4 className="footerTitle">Contact</h4>
          <p className="footerContact">📍 73rd Street, Mandalay</p>
          <p className="footerContact">✉ GoGoTravel@gmail.com</p>
          <p className="footerContact">📞 09783804846</p>
        </div>
      </div>

      <div className="footerBottom">
        <p>© {new Date().getFullYear()} GoGo Travel Agency. All rights reserved.</p>
      </div>
    </footer>
  );
}
