import { Link } from "react-router-dom";

const FAQ: [string, React.ReactNode][] = [
  [
    "Do I need an account to look around?",
    "No. You can browse subject names and try the practice questions. Lessons need an account.",
  ],
  [
    "Can a child create an account?",
    "No. Children cannot register themselves. Adults can create parent or guardian accounts; learner accounts and parental-consent verification are still being built.",
  ],
  [
    "Is the lesson content official?",
    "Not yet. The current lesson is demo content for testing and has not been verified against official KICD curriculum designs.",
  ],
  [
    "Which grades have lessons?",
    <>
      The platform is designed for Grades 1 to 9. Check what is published in the{" "}
      <Link className="underline" to="/home#grades">
        subject browser
      </Link>
      .
    </>,
  ],
  ["Is there an AI tutor?", "The lesson helper is currently a placeholder. No live AI model is connected."],
];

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
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-3xl font-bold">About Jifunze Quest</h1>
      <p>
        Jifunze Quest is a web-first learning platform being built for learners, teachers, parents and school
        administrators. It is a project in development and is not ready for use with real children.
      </p>
      <Section id="approach" title="How learning works">
        <p>In the current version:</p>
        <ul className="list-inside list-disc">
          <li>Lessons are linked to learning outcomes.</li>
          <li>The server marks answers and awards XP and badges.</li>
          <li>One quiz is not enough to show mastery.</li>
          <li>Progress is saved, so a learner can come back to it.</li>
        </ul>
        <p>
          <Link className="underline" to="/home#practice">
            Try a practice question
          </Link>
        </p>
      </Section>
      <Section id="safety" title="Child safety and privacy">
        <p>
          The software limits access by role: parents see linked children and teachers see learners in their classrooms.
        </p>
        <p>
          Important work is still open, including parental consent, data retention and deletion, AI moderation and a
          data protection review. This page is not a privacy policy.
        </p>
        <p>
          <Link className="underline" to="/contact?topic=Privacy and safety">
            Ask about privacy or safety
          </Link>
        </p>
      </Section>
      <Section id="faq" title="Common questions">
        {FAQ.map(([q, a]) => (
          <details key={q} className="rounded-xl border-2 border-glacier p-3 open:bg-glacier-soft">
            <summary className="cursor-pointer font-semibold">{q}</summary>
            <p className="mt-2">{a}</p>
          </details>
        ))}
      </Section>
      <p>
        Next:{" "}
        <Link className="underline" to="/contact">
          contact the team
        </Link>{" "}
        or{" "}
        <Link className="underline" to="/home">
          go home
        </Link>
        .
      </p>
    </div>
  );
}
