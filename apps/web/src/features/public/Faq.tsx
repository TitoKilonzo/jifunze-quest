import { Link } from "react-router-dom";

const FAQS: [string, React.ReactNode][] = [
  [
    "Do I need an account to explore Jifunze Quest?",
    "No. Anyone can browse grade levels, subject topics, and try the sample practice question on the home page without signing in.",
  ],
  [
    "Can a child create their own account?",
    "No. Children cannot self-register. Learner accounts are created by a school administrator and linked to classrooms and parents or guardians.",
  ],
  [
    "How do parents manage consent and child privacy?",
    <>
      Parents and guardians can review data scope, grant or withdraw consent per purpose, or submit a data deletion
      request from the Family workspace. Read our{" "}
      <Link className="underline" to="/privacy">
        Privacy Policy
      </Link>
      .
    </>,
  ],
  [
    "Is the curriculum verified against official KICD designs?",
    "The initial starter lesson pack (v0.1.0) is labeled as demo practice content for testing the platform while full KICD-verified packs are imported by school administrators.",
  ],
  [
    "Which grades and subjects are supported?",
    <>
      Jifunze Quest supports Kenya CBC Primary and Junior School (Grades 1 to 9). Browse available subjects on the{" "}
      <Link className="underline" to="/home#grades">
        home page
      </Link>
      .
    </>,
  ],
  [
    "How do teachers assign work and check results?",
    "Teachers can view enrolled classrooms, create classroom assignments, record practical observations, grant extra activity retries, and review learner reports.",
  ],
  [
    "What happens when I send a message on the Contact page?",
    "Your name, phone number, and message are routed to platform administrators for review and automatically removed after 90 days.",
  ],
];

export function Faq() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 py-8">
      <div>
        <h1 className="text-3xl font-bold">Frequently Asked Questions</h1>
        <p className="mt-2">Clear answers for parents, teachers, learners, and school administrators.</p>
      </div>
      <section className="card space-y-3">
        <div className="card-head">
          <h2 className="text-xl font-bold">Common questions</h2>
        </div>
        {FAQS.map(([question, answer]) => (
          <details key={question} className="rounded-xl border-2 border-glacier p-3 open:bg-glacier-soft">
            <summary className="min-h-12 cursor-pointer py-2 font-semibold">{question}</summary>
            <p className="mt-2 leading-relaxed">{answer}</p>
          </details>
        ))}
      </section>
      <div className="flex flex-wrap gap-3">
        <Link className="btn" to="/contact">
          Contact the team
        </Link>
        <Link
          className="inline-flex min-h-12 items-center rounded-xl border-2 border-ink bg-surface px-5 font-semibold hover:bg-glacier-soft"
          to="/home"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
