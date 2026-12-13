
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Compass,
  CreditCard,
  House,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import heroImage from "../assets/images/hero-vr.png";
import "../styles/welcome.css";

const platformFeatures = [
  {
    Icon: Compass,
    title: "Discover culture",
    description: "Explore traditional food, heritage and local experiences.",
  },
  {
    Icon: House,
    title: "Support communities",
    description: "Connect with local hosts and discover their stories.",
  },
  {
    Icon: CreditCard,
    title: "Book and pay",
    description: "Book experiences and use supported digital payment options.",
  },
];

export default function Welcome() {
  return (
    <main className="roots-welcome">
      <section className="welcome-visual">
        <img
          className="welcome-background"
          src={heroImage}
          alt="Exploring African heritage through virtual reality"
        />

        <div className="welcome-visual-overlay" />

        <Link to="/welcome" className="welcome-brand">
          <span className="welcome-brand-icon">
            <Sprout size={27} />
          </span>

          <span>
            Roots<span>Link</span>
            <small>HERITAGE · CULTURE · COMMUNITY</small>
          </span>
        </Link>

        <div className="welcome-visual-content">
          <span className="welcome-eyebrow">
            <span className="welcome-eyebrow-dot" />
            YOUR CULTURE. YOUR STORY.
          </span>

          <h1>
            Come closer to
            <br />
            <span>your roots.</span>
          </h1>

          <p>
            Discover the beauty of African heritage, explore traditional
            cuisine, experience local culture and connect with the communities
            behind every story.
          </p>

          <div className="welcome-visual-features">
            {platformFeatures.map(({ Icon, title, description }) => (
              <div className="welcome-feature-item" key={title}>
                <span className="welcome-feature-icon">
                  <Icon size={20} />
                </span>

                <span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="welcome-visual-footer">
          Rooted in tradition. Connected through technology.
        </div>
      </section>

      <section className="welcome-account-panel">
        <div className="welcome-account-content">
          <div className="welcome-mobile-brand">
            <span className="welcome-brand-icon">
              <Sprout size={25} />
            </span>

            <span>
              Roots<span>Link</span>
            </span>
          </div>

          <div className="welcome-heading">
            <span className="welcome-heading-label">
              WELCOME TO ROOTSLINK
            </span>

            <h2>Your journey starts here.</h2>

            <p>
              Explore African heritage, discover local experiences and
              connect with communities.
            </p>
          </div>

          <div className="welcome-action-list">
            <Link to="/login" className="welcome-primary-button">
              Log in to RootsLink
              <ArrowRight size={18} />
            </Link>

            <div className="welcome-registration-heading">
              <span>New to RootsLink?</span>
              <span>Create your account</span>
            </div>

            <Link
              to="/signup-visitor"
              className="welcome-registration-card"
            >
              <span className="welcome-role-icon">
                <Compass size={23} />
              </span>

              <span className="welcome-registration-details">
                <strong>Join as a visitor</strong>
                <small>
                  Discover, book and experience local culture.
                </small>
              </span>

              <ArrowRight size={18} />
            </Link>

            <Link
              to="/signup-host"
              className="welcome-registration-card"
            >
              <span className="welcome-role-icon">
                <House size={23} />
              </span>

              <span className="welcome-registration-details">
                <strong>Join as a host</strong>
                <small>
                  Share your culture and apply to offer experiences.
                </small>
              </span>

              <ArrowRight size={18} />
            </Link>

            <div className="welcome-host-notice">
              <ShieldCheck size={19} />

              <p>
                Host accounts require verification before experiences can be
                published or payments received.
              </p>
            </div>
          </div>

          <div className="welcome-account-note">
            <span className="welcome-note-icon">
              <Sprout size={17} />
            </span>

            <p>
              Every experience helps preserve our heritage and support the
              communities that share it.
            </p>
          </div>
        </div>

        <footer className="welcome-panel-footer">
          <span>© {new Date().getFullYear()} RootsLink</span>
          <span>Discover · Experience · Connect</span>
        </footer>
      </section>
    </main>
  );
}
