import { Link } from "react-router-dom";

export const PRIVACY_POLICY_VERSION = "2026.12";

export function Privacy() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 py-8">
      <div>
        <h1 className="text-3xl font-bold">Privacy Policy</h1>
        <p className="mt-2 text-sm font-semibold">
          Draft version {PRIVACY_POLICY_VERSION} · Requires DPO and legal review before production use
        </p>
      </div>

      <section className="card space-y-2">
        <div className="card-head">
          <h2 className="text-xl font-bold">1. Who this policy covers</h2>
        </div>
        <p>
          Jifunze Quest is built for learners in Grades 1 to 9, their parents or legal guardians, teachers, and school
          administrators. We collect only the minimum information needed to run classroom lessons, mark quizzes, and
          report progress.
        </p>
      </section>

      <section className="card space-y-2">
        <div className="card-head">
          <h2 className="text-xl font-bold">2. Children&apos;s data and parental consent</h2>
        </div>
        <ul className="list-inside list-disc space-y-1">
          <li>Learners cannot create accounts directly; schools provision learner accounts using a school-issued ID.</li>
          <li>
            Parents and guardians can review every data-processing purpose, grant or withdraw consent at any time, and
            inspect their consent history inside the Parent workspace.
          </li>
          <li>
            Withdrawing consent pauses optional tracking and study helpers immediately while keeping core school records
            protected.
          </li>
        </ul>
      </section>

      <section className="card space-y-2">
        <div className="card-head">
          <h2 className="text-xl font-bold">3. Information we store</h2>
        </div>
        <ul className="list-inside list-disc space-y-1">
          <li>Account details: display name, role, school-issued ID or adult email address, and encrypted password hash.</li>
          <li>Learning records: lesson progress, quiz responses, scores, mastery levels, and teacher observations.</li>
          <li>Contact inquiries: name, phone number, and message submitted through the public contact form.</li>
          <li>Technical logs: security audit trails and request IDs without storing child responses or passwords.</li>
        </ul>
      </section>

      <section className="card space-y-2">
        <div className="card-head">
          <h2 className="text-xl font-bold">4. Data retention and your rights</h2>
        </div>
        <p>
          Under Kenya&apos;s Data Protection Act, 2019, guardians and adult users have the right to access, correct, and
          request deletion (erasure) of personal data:
        </p>
        <ul className="list-inside list-disc space-y-1">
          <li>Public contact messages are automatically deleted 90 days after submission.</li>
          <li>Expired sign-in sessions and password reset tokens are purged regularly.</li>
          <li>
            Parents can submit a tracked child data deletion request from the Parent dashboard. Platform administrators
            review, approve, and anonymise learner personal data while retaining non-identifying audit references.
          </li>
        </ul>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link className="btn" to="/contact">
          Ask a privacy question
        </Link>
        <Link
          className="inline-flex min-h-12 items-center rounded-xl border-2 border-ink bg-surface px-5 font-semibold hover:bg-glacier-soft"
          to="/terms"
        >
          Read Terms of Service
        </Link>
      </div>
    </div>
  );
}
