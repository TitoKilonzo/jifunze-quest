import { Link } from "react-router-dom";
import { GradeExplorer } from "./GradeExplorer";
import { PracticeDemo } from "./PracticeDemo";
import { RoleGuide } from "./RoleGuide";

export function Home() {
  return (
    <>
      <div className="border-b-4 border-racing bg-glacier px-4 py-12 text-center">
        <h1 className="text-4xl font-bold sm:text-5xl">
          Jifunze <span className="rounded-xl bg-racing px-3 text-white">Quest</span>
        </h1>
        <p className="mt-4 text-xl font-semibold">Learn. Play. Discover. Grow.</p>
        <p className="mx-auto mt-2 max-w-xl">
          A gamified CBC learning platform in development, designed for Grades 1 to 9.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link className="btn" to="/home#grades">
            Explore subjects
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-xl border-2 border-ink bg-surface px-5 font-semibold"
            to="/about"
          >
            Learn about us
          </Link>
        </div>
      </div>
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
