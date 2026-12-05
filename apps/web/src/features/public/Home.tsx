import { Link } from "react-router-dom";
import { GradeExplorer } from "./GradeExplorer";
import { PracticeDemo } from "./PracticeDemo";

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
              Explore the current Grade 1 demo curriculum, try a sample practice question, and see how a school-safe
              learning adventure works.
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
              <span>Grade 1 demo content</span>
              <span>Sample practice</span>
              <span>No saved progress</span>
            </div>
          </div>
          <div className="home-hero-scene">
            <img
              className="home-hero-image"
              src="/learning-quest-world.svg"
              alt="A 3D learning quest board with an open book, practice card, and star milestones."
              loading="eager"
              decoding="async"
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
      <div className="mx-auto grid max-w-5xl items-start gap-4 p-4">
        <GradeExplorer />
        <PracticeDemo />
        <p>
          Have a question?{" "}
          <Link className="underline" to="/contact">
            Contact the team
          </Link>{" "}
          or read the{" "}
          <Link className="underline" to="/faq">
            frequently asked questions
          </Link>
          .
        </p>
      </div>
    </>
  );
}
