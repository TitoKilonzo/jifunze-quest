import { Link } from "react-router-dom";
import { RoleGuide } from "./RoleGuide";

const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="card">
    <div className="card-head">
      <h2 className="text-xl font-bold">{title}</h2>
    </div>
    <div className="space-y-2">{children}</div>
  </section>
);

export function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 py-8">
      <h1 className="text-3xl font-bold">About Jifunze Quest</h1>
      <p>
        Jifunze Quest is a calm, school-safe learning platform for Kenya CBC learners in Grades 1 to 9, their parents or
        guardians, teachers, and school administrators.
      </p>
      <Section id="approach" title="How learning works">
        <ul className="list-inside list-disc space-y-1">
          <li>Every lesson maps directly to structured learning outcomes.</li>
          <li>Answers are marked on the server, awarding XP, quests, and badges fairly.</li>
          <li>Mastery builds gradually across multiple activities and teacher observations.</li>
          <li>Progress is saved automatically so learners can continue at their own pace.</li>
        </ul>
        <p>
          <Link className="underline" to="/home#practice">
            Try a practice question
          </Link>
        </p>
      </Section>

      <RoleGuide />

      <Section id="safety" title="Child safety and privacy">
        <p>
          Access is strictly limited by role: parents see only their linked children, and teachers see only learners in
          their assigned classrooms.
        </p>
        <p>
          Guardians control consent preferences per purpose and can request child data deletion from their dashboard at
          any time.
        </p>
        <p className="flex flex-wrap gap-4 pt-1">
          <Link className="underline font-semibold" to="/privacy">
            Read our Privacy Policy
          </Link>
          <Link className="underline font-semibold" to="/terms">
            Read our Terms of Service
          </Link>
          <Link className="underline font-semibold" to="/faq">
            Read common questions
          </Link>
        </p>
      </Section>

      <p>
        Need help from our team?{" "}
        <Link className="underline" to="/contact">
          Send us a message
        </Link>{" "}
        or{" "}
        <Link className="underline" to="/home">
          return home
        </Link>
        .
      </p>
    </div>
  );
}
