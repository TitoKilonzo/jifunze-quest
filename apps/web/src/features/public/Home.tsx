import { Link } from "react-router-dom";
import { GradeExplorer } from "./GradeExplorer";
import { PracticeDemo } from "./PracticeDemo";
import { RoleGuide } from "./RoleGuide";

export function Home() {
  return (
    <>
      <section className="home-hero">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <p className="home-hero-eyebrow">
              <span aria-hidden="true">✦</span> A CBC learning adventure
            </p>
            <h1>
              Big ideas.
              <br />
              <span>Small quests.</span>
            </h1>
            <p className="home-hero-description">
              Explore subjects, try a practice round, and celebrate every step forward in a playful learning world
              designed for curious minds.
            </p>
            <div className="home-hero-actions">
              <Link className="btn" to="/home#grades">
                Explore subjects
              </Link>
              <Link className="home-hero-secondary" to="/home#practice">
                Try a practice question
                <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="home-hero-highlights" aria-label="Platform highlights">
              <span>Grades 1–9</span>
              <span>Learn by play</span>
              <span>Progress at your pace</span>
            </div>
          </div>
          <div className="home-hero-scene">
            <img
              className="home-hero-image"
              src="/learning-quest-world.svg"
              alt="A 3D learning quest board with an open book, practice card, and star milestones."
            />
            <Link className="home-hero-hotspot home-hero-hotspot--grades" to="/home#grades">
              <span className="home-hero-hotspot-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M4 5h16v15H4zM8 3v4M16 3v4M4 9h16M8 13h3M8 17h3" />
                </svg>
              </span>
              <span>
                <small>CHOOSE A PATH</small>
                <strong>Explore subjects</strong>
              </span>
            </Link>
            <Link className="home-hero-hotspot home-hero-hotspot--practice" to="/home#practice">
              <span className="home-hero-hotspot-icon home-hero-hotspot-icon--gold" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="m5 12 4 4L19 6M12 3a9 9 0 1 0 9 9" />
                </svg>
              </span>
              <span>
                <small>READY WHEN YOU ARE</small>
                <strong>Try a question</strong>
              </span>
            </Link>
            <span className="home-hero-level" aria-hidden="true">
              <span>★</span> Quest 01
            </span>
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-5xl items-start gap-4 p-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <GradeExplorer />
        </div>
        <PracticeDemo />
        <RoleGuide />
        <p className="md:col-span-2">
          Have a question?{" "}
          <Link className="underline" to="/contact">
            Contact the team
          </Link>{" "}
          or read the{" "}
          <Link className="underline" to="/about#faq">
            common questions
          </Link>
          .
        </p>
      </div>
    </>
  );
}
