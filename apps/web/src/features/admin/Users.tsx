import { useState, type FormEvent } from "react";
import { Button, ErrorNote, Field, SelectField, Title } from "@jq/ui";
import { api } from "../../services/api";

export function AdminUsers() {
  const [role, setRole] = useState("LEARNER");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    setMessage("");
    setError("");
    const email = String(form.get("email") ?? "").trim();
    const schoolIssuedId = String(form.get("schoolIssuedId") ?? "").trim();
    try {
      await api("/admin/users", {
        method: "POST",
        body: {
          displayName: form.get("displayName"),
          ...(email && { email }),
          ...(schoolIssuedId && { schoolIssuedId }),
          role: form.get("role"),
          temporaryPassword: form.get("temporaryPassword"),
        },
      });
      formElement.reset();
      setRole("LEARNER");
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
          <Field name="displayName" minLength={2} maxLength={80} required />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Role</span>
          <SelectField name="role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="LEARNER">Learner</option>
            <option value="TEACHER">Teacher</option>
            <option value="PARENT">Parent/guardian</option>
            <option value="ADMIN">Administrator</option>
          </SelectField>
        </label>
        {role === "LEARNER" && (
          <label className="block space-y-1.5 font-semibold">
            <span>School-issued ID</span>
            <Field name="schoolIssuedId" minLength={3} maxLength={40} placeholder="e.g. JQ-G1-002" />
            <span className="block text-xs font-normal">
              Required if the learner does not have an email address.
            </span>
          </label>
        )}
        <label className="block space-y-1.5 font-semibold">
          <span>{role === "LEARNER" ? "Email (optional if school ID is provided)" : "Email"}</span>
          <Field name="email" type="email" maxLength={200} required={role !== "LEARNER"} />
        </label>
        <label className="block space-y-1.5 font-semibold">
          <span>Temporary password</span>
          <Field
            name="temporaryPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={200}
            required
          />
          <span className="block text-xs font-normal">The user must change this password at their first sign-in.</span>
        </label>
        <Button type="submit" className="w-full">
          Create account
        </Button>
      </form>
    </div>
  );
}
