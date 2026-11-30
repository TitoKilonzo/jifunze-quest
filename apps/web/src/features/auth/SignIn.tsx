import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, Link } from "react-router-dom";
import { ErrorNote } from "../../components/ui";
import { homeFor, useAuth } from "./AuthContext";

export function SignIn() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={homeFor(user.roles)} replace />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const u = await signIn(String(form.get("email")), String(form.get("password")));
      navigate(homeFor(u.roles));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-sm p-4 py-12">
      <form onSubmit={submit} className="card space-y-4">
        <div className="card-head">
          <h1 className="text-2xl font-bold">Sign in</h1>
        </div>
        {error && <ErrorNote message={error} />}
        <label className="block">
          Email
          <input className="field" name="email" type="email" autoComplete="username" required />
        </label>
        <label className="block">
          Password
          <input className="field" name="password" type="password" autoComplete="current-password" required />
        </label>
        <button className="btn w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="text-sm">
          <Link className="underline" to="/auth/forgot-password">
            Forgot password?
          </Link>
        </p>
      </form>
      <p className="mt-4 text-center text-sm">
        No account?{" "}
        <Link className="underline" to="/about#faq">
          See how accounts work
        </Link>
      </p>
    </div>
  );
}
