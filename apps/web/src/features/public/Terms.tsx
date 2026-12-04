import { Link } from "react-router-dom";

export function Terms() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 py-8">
      <div>
        <h1 className="text-3xl font-bold">Terms of Service</h1>
        <p className="mt-2 text-sm font-semibold">Draft version 2026.12 · Requires legal review before production use</p>
      </div>

      <section className="card space-y-2">
        <div className="card-head">
          <h2 className="text-xl font-bold">1. Accounts and eligibility</h2>
        </div>
        <p>
          Self-registration is restricted to adults (parents, guardians, teachers, or school staff). Learner accounts are
          created by school administrators and must only be used by the assigned student. Do not share passwords across
          accounts.
        </p>
      </section>

      <section className="card space-y-2">
        <div className="card-head">
          <h2 className="text-xl font-bold">2. Respectful use and child safety</h2>
        </div>
        <p>
          Jifunze Quest is a school-safe learning environment. Users must not upload unlawful content, attempt to access
          another learner&apos;s records, or submit private student details inside public contact messages. Learner
          leaderboards use nicknames only and can be turned off at any time.
        </p>
      </section>

      <section className="card space-y-2">
        <div className="card-head">
          <h2 className="text-xl font-bold">3. Curriculum content</h2>
        </div>
        <p>
          Starter demo lessons are provided to evaluate platform features and clearly labeled when not yet verified
          against official KICD designs. School administrators are responsible for reviewing and approving curriculum
          packs before publishing them to classrooms.
        </p>
      </section>

      <section className="card space-y-2">
        <div className="card-head">
          <h2 className="text-xl font-bold">4. Availability and changes</h2>
        </div>
        <p>
          The platform uses role-based access controls and data retention rules as described in our{" "}
          <Link className="underline" to="/privacy">
            Privacy Policy
          </Link>
          . For school support or questions about these terms, reach out through our contact form.
        </p>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link className="btn" to="/contact">
          Contact support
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
