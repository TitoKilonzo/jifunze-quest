import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button, ErrorNote, Field } from "@jq/ui";
import { api } from "../../services/api";
import { useApi } from "../../hooks/useApi";
import { homeFor, useAuth } from "./AuthContext";

function AuthPanel({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="auth-stage px-4 py-8 md:px-8 md:py-12">
      <div className="auth-portal">
        <div className="auth-portal-top">
          <Link className="auth-home-link" to="/home">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
              <path d="m15 18-6-6 6-6" />
            </svg>
            Back to home
          </Link>
          <span className="auth-portal-label">Account portal</span>
        </div>
        <div className="auth-portal-grid">
          <aside className="auth-welcome" aria-labelledby="portal-welcome-title">
            <p className="auth-welcome-kicker">JIFUNZE QUEST</p>
            <h2 id="portal-welcome-title">Your learning journey starts here.</h2>
            <p className="auth-welcome-copy">
              A welcoming space for families to support curious minds as they explore, practice, and grow.
            </p>
            <ul className="auth-portal-steps" aria-label="Explore the learning portal">
              <li>
                <span>01</span> Explore
              </li>
              <li>
                <span>02</span> Practice
              </li>
              <li>
                <span>03</span> Grow
              </li>
            </ul>
          </aside>
          <div className="auth-scene">
            <section className="auth-card card relative overflow-hidden p-6 sm:p-8" aria-labelledby="auth-title">
              <div className="auth-decoration" aria-hidden="true">
                <div className="auth-orb">
                  <span>JQ</span>
                </div>
                <i />
                <i />
              </div>
              <div className="relative z-10 space-y-5">
                <div className="space-y-2 pr-16">
                  <p className="text-sm font-bold uppercase tracking-[0.18em] text-racing">Jifunze Quest</p>
                  <h1 id="auth-title" className="text-3xl font-extrabold tracking-tight">
                    {title}
                  </h1>
                  <p className="text-sm leading-6">{intro}</p>
                </div>
                {children}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SignIn() {
  const { user, signIn } = useAuth();
  const { data: publicConfig } = useApi<{ passwordResetEnabled: boolean }>("/public/config");
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [registeredIdentifier] = useState(() => {
    const state: unknown = location.state;
    if (typeof state !== "object" || state === null || !("identifier" in state)) return "";
    return typeof state.identifier === "string" ? state.identifier : "";
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const accountCreated = searchParams.get("registered") === "1";
  const passwordReset = searchParams.get("passwordReset") === "1";
  if (user) return <Navigate to={user.mustChangePassword ? "/auth/change-password" : homeFor(user.roles)} replace />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const u = await signIn(String(form.get("identifier")), String(form.get("password")));
      navigate(u.mustChangePassword ? "/auth/change-password" : homeFor(u.roles));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPanel title="Welcome back" intro="Sign in to pick up where your learning journey left off.">
      <form onSubmit={submit} className="space-y-4">
        {accountCreated && (
          <p className="rounded-xl bg-glacier-soft p-3 text-sm" role="status">
            Your account has been created. Sign in with your registered email and password.
          </p>
        )}
        {passwordReset && (
          <p className="rounded-xl bg-glacier-soft p-3 text-sm" role="status">
            Password reset. Sign in with your new password.
          </p>
        )}
        {error && <ErrorNote message={error} />}
        <label className="block space-y-1.5 font-semibold">
          <span>Email or school ID</span>
          <Field name="identifier" type="text" autoComplete="username" defaultValue={registeredIdentifier} required />
          <span className="block text-xs font-normal">
            Adults: enter the email address registered to your account. Learners: enter the school-issued ID provided by
            your school.
          </span>
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Password</span>
          <Field name="password" type="password" autoComplete="current-password" required />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          {publicConfig?.passwordResetEnabled && (
            <Link className="font-semibold underline" to="/auth/forgot-password">
              Forgot password?
            </Link>
          )}
          <Link className="font-semibold underline" to="/auth/register">
            Create an account
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </AuthPanel>
  );
}

export function SignUp() {
  const { user, signUp } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.mustChangePassword ? "/auth/change-password" : homeFor(user.roles)} replace />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const email = String(form.get("email")).trim().toLowerCase();
      await signUp(String(form.get("displayName")), email, String(form.get("password")));
      navigate("/auth/sign-in?registered=1", { replace: true, state: { identifier: email } });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPanel title="Create your account" intro="Set up a parent or guardian account to get started.">
      <form onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <label className="block space-y-1.5 font-semibold">
          <span>Your name</span>
          <input
            className="field"
            name="displayName"
            type="text"
            autoComplete="name"
            minLength={2}
            maxLength={80}
            required
          />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Email</span>
          <input className="field" name="email" type="email" autoComplete="email" maxLength={200} required />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Password</span>
          <input
            className="field"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={200}
            required
          />
          <span className="block text-xs font-normal">Use at least 12 characters.</span>
        </label>
        <label className="flex items-start gap-3 text-sm leading-5">
          <input className="mt-1 shrink-0" name="adultConfirmation" type="checkbox" required />
          <span>I am an adult creating a parent or guardian account.</span>
        </label>
        <p className="rounded-xl bg-glacier-soft p-3 text-sm leading-5">
          This creates an adult account only. Children cannot sign themselves up; learner accounts require the
          parental-consent process.
        </p>
        <button className="btn w-full" disabled={busy}>
          {busy ? "Creating account..." : "Create account"}
        </button>
        <p className="text-center text-sm">
          Already have an account?{" "}
          <Link className="font-semibold underline" to="/auth/sign-in">
            Sign in
          </Link>
        </p>
      </form>
    </AuthPanel>
  );
}

export function ChangePassword() {
  const { user, changePassword } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!user) return <Navigate to="/auth/sign-in" replace />;
  if (!user.mustChangePassword) return <Navigate to={homeFor(user.roles)} replace />;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const currentPassword = String(form.get("currentPassword"));
    const newPassword = String(form.get("newPassword"));
    if (newPassword !== String(form.get("confirmPassword"))) {
      setError("The new passwords do not match.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const updatedUser = await changePassword(currentPassword, newPassword);
      navigate(homeFor(updatedUser.roles), { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPanel title="Change your password" intro="Choose a new password before continuing to your account.">
      <form onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <label className="block space-y-1.5 font-semibold">
          <span>Temporary password</span>
          <input className="field" name="currentPassword" type="password" autoComplete="current-password" required />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>New password</span>
          <input
            className="field"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={200}
            required
          />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Confirm new password</span>
          <input
            className="field"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={200}
            required
          />
        </label>
        <button className="btn w-full" disabled={busy}>
          {busy ? "Updating password..." : "Change password"}
        </button>
      </form>
    </AuthPanel>
  );
}

export function ForgotPassword() {
  const { data: publicConfig, error: configError } = useApi<{ passwordResetEnabled: boolean }>("/public/config");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/auth/forgot-password", { method: "POST", body: { email: String(form.get("email")) } });
      setSubmitted(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPanel title="Reset your password" intro="We’ll send a reset link if an account matches that email address.">
      {configError || publicConfig?.passwordResetEnabled === false ? (
        <div className="space-y-4">
          <p role="status">Password reset is temporarily unavailable. Please contact your school administrator.</p>
          <Link className="font-semibold underline" to="/auth/sign-in">
            Return to sign in
          </Link>
        </div>
      ) : !publicConfig ? (
        <p role="status">Checking password reset availability...</p>
      ) : submitted ? (
        <div className="space-y-4">
          <p role="status" className="rounded-xl bg-glacier-soft p-3 text-sm">
            If an account exists for that email, reset instructions will be sent.
          </p>
          <Link className="font-semibold underline" to="/auth/sign-in">
            Return to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorNote message={error} />}
          <label className="block space-y-1.5 font-semibold">
            <span>Email</span>
            <input className="field" name="email" type="email" autoComplete="email" maxLength={200} required />
          </label>
          <button className="btn w-full" disabled={busy}>
            {busy ? "Sending..." : "Send reset link"}
          </button>
          <Link className="block text-center text-sm font-semibold underline" to="/auth/sign-in">
            Return to sign in
          </Link>
        </form>
      )}
    </AuthPanel>
  );
}

export function ResetPassword() {
  const { data: publicConfig } = useApi<{ passwordResetEnabled: boolean }>("/public/config");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [token] = useState(() => searchParams.get("token") ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (searchParams.has("token")) navigate("/auth/reset-password", { replace: true });
  }, [navigate, searchParams]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("newPassword"));
    if (newPassword !== String(form.get("confirmPassword"))) {
      setError("The new passwords do not match.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await api("/auth/reset-password", { method: "POST", body: { token, newPassword } });
      navigate("/auth/sign-in?passwordReset=1", { replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthPanel
      title="Choose a new password"
      intro="Your reset link can only be used once and expires after 30 minutes."
    >
      {!token ? (
        <div className="space-y-4">
          <p role="alert">This reset link is invalid or has expired. Request a new one to continue.</p>
          {publicConfig?.passwordResetEnabled && (
            <Link className="font-semibold underline" to="/auth/forgot-password">
              Request another reset link
            </Link>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorNote message={error} />}
          <label className="block space-y-1.5 font-semibold">
            <span>New password</span>
            <input
              className="field"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={200}
              required
            />
          </label>
          <label className="block space-y-1.5 font-semibold">
            <span>Confirm new password</span>
            <input
              className="field"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={200}
              required
            />
          </label>
          <button className="btn w-full" disabled={busy}>
            {busy ? "Updating..." : "Reset password"}
          </button>
        </form>
      )}
    </AuthPanel>
  );
}
