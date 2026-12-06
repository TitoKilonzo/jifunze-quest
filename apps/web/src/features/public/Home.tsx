import { Link } from "react-router-dom";
import { HeroWorld } from "../../components/world/HeroWorld";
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
          <HeroWorld />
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
