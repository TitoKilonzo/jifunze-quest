import { useState, type FormEvent } from "react";
import { ErrorNote, Title } from "../../components/ui";
import { api } from "../../services/api";

export function AdminUsers() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    setMessage("");
    setError("");
    try {
      await api("/admin/users", {
        method: "POST",
        body: {
          displayName: form.get("displayName"),
          email: form.get("email"),
          role: form.get("role"),
          temporaryPassword: form.get("temporaryPassword"),
        },
      });
      formElement.reset();
      setMessage("Account created. Give the temporary password to the user through a secure channel.");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <Title>Create an account</Title>
      {error && <ErrorNote message={error} />}
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}
      <form className="card max-w-xl space-y-4" onSubmit={submit}>
        <label className="block space-y-1.5 font-semibold">
          <span>Name</span>
          <input className="field" name="displayName" minLength={2} maxLength={80} required />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Email</span>
          <input className="field" name="email" type="email" maxLength={200} required />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Role</span>
          <select className="field" name="role" defaultValue="LEARNER">
            <option value="LEARNER">Learner</option>
            <option value="TEACHER">Teacher</option>
            <option value="PARENT">Parent/guardian</option>
            <option value="ADMIN">Administrator</option>
          </select>
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Temporary password</span>
          <input
            className="field"
            name="temporaryPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={200}
            required
          />
          <span className="block text-xs font-normal">The user must change this password at their first sign-in.</span>
        </label>
        <button className="btn w-full">Create account</button>
      </form>
    </div>
  );
}
