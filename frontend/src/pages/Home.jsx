import React from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Review from "./Review";
import { useNavigate } from "react-router-dom";

import p1 from "../assets/p1.jpg";
import p2 from "../assets/p2.jpg";
import p3 from "../assets/p3.jpg";

const Home = () => {
  const navigate = useNavigate();

  return (
    <div className="homePage">
      {/* Navbar (optional) */}
      {/* <Navbar /> */}

      <main className="heroWrap">
        <section className="heroLeft">
          <h1 className="heroTitle">
            Welcome to <br />
            <span className="heroAccent">Golden Land Myanmar</span>
          </h1>

          <p className="heroDesc">
            Golden pagodas, kind smiles, endless beauty.
            <br />
            Discover the soul of Myanmar with us.
          </p>

          <button
            className="heroBtn"
            onClick={() => navigate("/destinations")}
          >
            Choose Your Destination
          </button>
        </section>

        <section className="heroRight">
          <div className="photoStack">
            <div
              className="photoCard photo1"
              style={{ backgroundImage: `url(${p1})` }}
            />
            <div
              className="photoCard photo2"
              style={{ backgroundImage: `url(${p2})` }}
            />
            <div
              className="photoCard photo3"
              style={{ backgroundImage: `url(${p3})` }}
            />
          </div>
        </section>
      </main>

      {/* ✅ Review section */}
      <Review />

      {/* ✅ Footer now shows BELOW review */}
      <Footer />
    </div>
  );
};

export default Home;
