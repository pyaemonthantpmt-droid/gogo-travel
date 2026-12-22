import React from "react";
import "../App.css";
import Footer from "../components/Footer";
const About = () => {
  return (
    <div className="about-container">

      {/* Hero */}
      <section className="about-hero">
        <div className="hero-overlay">
          <h1>About GoGo Travel</h1>
          <p>Your trusted travel recommendation platform</p>
        </div>
      </section>

      {/* 2x2 SECTION GRID */}
      <section className="section-grid">

        {/* Who We Are */}
        <div className="section-card">
          <h2>Who We Are</h2>
          <p>
            GoGo Travel is a web-based travel recommendation platform that helps
            travelers discover destinations, accommodations, restaurants, and
            tourist attractions in one place.
          </p>
        </div>

        {/* Mission */}
        <div className="section-card">
          <h2>Our Mission</h2>
          <p>
            To make travel planning easier, smarter, and more enjoyable by
            connecting travelers with trusted recommendations.
          </p>
        </div>

        {/* What We Offer */}
        <div className="section-card">
          <h2>What We Offer</h2>
          <ul>
            <li>Travel destinations & guides</li>
            <li>Hotels & budget stays</li>
            <li>Restaurants & local food</li>
            <li>Tourist attractions</li>
          </ul>
        </div>

        {/* Why Choose Us */}
        <div className="section-card">
          <h2>Why Choose Us</h2>
          <ul>
            <li>Simple & user-friendly design</li>
            <li>Budget-focused recommendations</li>
            <li>Local & international travel</li>
            <li>Modern web technologies</li>
          </ul>
        </div>

      </section>

      {/* Developer */}
      <section className="developer-section">
        <h2>About the Developer</h2>
        <p>
          This project is developed by a Computer Science and Engineering student
          with a strong interest in web development and real-world applications.
        </p>
      </section>
     <Footer />
    </div>
    
  );
  
};

export default About;
