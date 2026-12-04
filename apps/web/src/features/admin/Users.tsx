import { useState, type FormEvent } from "react";
import type { AdminUserListResponse, ErasureRequestRecord, PaginationMeta } from "@jq/shared-types";
import { Button, ErrorNote, Field, Loading, Pagination, SelectField, Title } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api } from "../../services/api";

export function AdminUsers() {
  const [role, setRole] = useState("LEARNER");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // JQ-107: search, filter, and pagination state
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);

  // Erasure requests queue pagination & notes
  const [erasurePage, setErasurePage] = useState(1);
  const [erasureReason, setErasureReason] = useState<Record<string, string>>({});

  // Confirmation & action state
  const [confirmEraseId, setConfirmEraseId] = useState<string | null>(null);
  const [confirmStatusUserId, setConfirmStatusUserId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (searchQuery) params.set("q", searchQuery);
  if (filterRole) params.set("role", filterRole);
  if (filterStatus) params.set("status", filterStatus);

  const {
    data: directory,
    error: directoryError,
    reload,
  } = useApi<AdminUserListResponse>(`/admin/users?${params.toString()}`);

  const {
    data: erasureData,
    error: erasureError,
    reload: reloadErasure,
  } = useApi<{ requests: ErasureRequestRecord[]; pagination: PaginationMeta }>(
    `/admin/erasure-requests?page=${erasurePage}&pageSize=10`,
  );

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
      reload();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function applySearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  async function toggleUserStatus(userId: string, nextStatus: "ACTIVE" | "DISABLED") {
    setActionBusy(true);
    setMessage("");
    setError("");
    try {
      await api(`/admin/users/${userId}/status`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      setConfirmStatusUserId(null);
      setMessage(nextStatus === "DISABLED" ? "Account deactivated and active sessions revoked." : "Account activated.");
      reload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function eraseUser(userId: string) {
    setActionBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await api<{ id: string; erasedAt: string; alreadyErased: boolean }>(`/admin/users/${userId}/erase`, {
        method: "POST",
      });
      setConfirmEraseId(null);
      setMessage(
        res.alreadyErased
          ? "Account was already anonymised."
          : `Personal data erased and sessions revoked at ${new Date(res.erasedAt).toLocaleString()}.`,
      );
      reload();
      reloadErasure();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function reviewErasure(requestId: string, status: "APPROVED" | "REJECTED" | "COMPLETED") {
    setActionBusy(true);
    setMessage("");
    setError("");
    try {
      const reason = erasureReason[requestId]?.trim();
      await api(`/admin/erasure-requests/${requestId}/review`, {
        method: "POST",
        body: { status, ...(reason ? { reason } : {}) },
      });
      setMessage(`Erasure request updated to ${status.toLowerCase()}. Guardian has been notified.`);
      reload();
      reloadErasure();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function runRetentionPurge() {
    setActionBusy(true);
    setMessage("");
    setError("");
    try {
      const res = await api<{
        purgedSessions: number;
        purgedResetTokens: number;
        purgedContactMessages: number;
      }>("/admin/retention/purge", { method: "POST" });
      setMessage(
        `Retention purge complete: ${res.purgedSessions} expired session(s), ${res.purgedResetTokens} expired reset token(s), and ${res.purgedContactMessages} expired contact message(s) removed.`,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Title>Users and accounts</Title>
      {error && <ErrorNote message={error} />}
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}

      <section className="card max-w-xl space-y-4">
        <div className="card-head">
          <h2 className="text-xl font-bold">Create an account</h2>
        </div>
        <form className="space-y-4" onSubmit={(e) => void submit(e)}>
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
      </section>

      <section className="card space-y-4">
        <div className="card-head flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Child data erasure requests</h2>
        </div>
        {erasureError && <ErrorNote message={erasureError} onRetry={reloadErasure} />}
        {!erasureData && !erasureError && <Loading />}
        {erasureData && !erasureData.requests.length && (
          <p className="text-sm">No guardian data erasure requests yet.</p>
        )}
        {erasureData && erasureData.requests.length > 0 && (
          <div className="space-y-3">
            {erasureData.requests.map((req) => (
              <article key={req.id} className="rounded-xl border border-glacier p-3 space-y-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">
                    {req.learnerName}
                    {req.learnerSchoolId ? ` (${req.learnerSchoolId})` : ""} · requested by {req.guardianName}
                  </p>
                  <span className="rounded-lg bg-glacier-soft px-2 py-1 text-xs font-bold">{req.status}</span>
                </div>
                <p className="text-xs text-ink-soft">
                  Submitted {new Date(req.createdAt).toLocaleString()}
                  {req.guardianEmail ? ` · Guardian email: ${req.guardianEmail}` : ""}
                </p>
                {req.reason && <p className="text-xs">Note: {req.reason}</p>}
                {req.status !== "COMPLETED" && req.status !== "REJECTED" && (
                  <div className="space-y-2 pt-1">
                    <Field
                      value={erasureReason[req.id] ?? ""}
                      onChange={(e) => setErasureReason((prev) => ({ ...prev, [req.id]: e.target.value }))}
                      placeholder="Review note or rejection reason…"
                      maxLength={500}
                    />
                    <div className="flex flex-wrap gap-2">
                      {req.status === "PENDING" && (
                        <>
                          <button
                            type="button"
                            className="min-h-12 rounded-xl border border-glacier px-4 text-xs font-semibold"
                            disabled={actionBusy}
                            onClick={() => void reviewErasure(req.id, "APPROVED")}
                          >
                            Approve request
                          </button>
                          <button
                            type="button"
                            className="min-h-12 rounded-xl border border-crimson px-4 text-xs font-semibold text-crimson"
                            disabled={actionBusy}
                            onClick={() => void reviewErasure(req.id, "REJECTED")}
                          >
                            Reject
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="min-h-12 rounded-xl bg-crimson px-4 text-xs font-semibold text-white"
                        disabled={actionBusy}
                        onClick={() => void reviewErasure(req.id, "COMPLETED")}
                      >
                        Complete erasure now
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
            <Pagination
              page={erasureData.pagination.page}
              totalPages={erasureData.pagination.totalPages}
              total={erasureData.pagination.total}
              onPageChange={setErasurePage}
            />
          </div>
        )}
      </section>

      <section className="card space-y-4">
        <div className="card-head flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">User directory</h2>
          <button
            type="button"
            className="min-h-12 rounded-xl border border-glacier px-4 text-sm font-semibold"
            disabled={actionBusy}
            onClick={() => void runRetentionPurge()}
          >
            Run retention purge
          </button>
        </div>

        <form onSubmit={applySearch} className="flex flex-wrap items-end gap-3">
          <label className="block min-w-52 flex-1 space-y-1 text-sm font-semibold">
            <span>Search by name, email, or school ID</span>
            <Field
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search users…"
              maxLength={100}
            />
          </label>
          <label className="block space-y-1 text-sm font-semibold">
            <span>Filter role</span>
            <SelectField
              value={filterRole}
              onChange={(e) => {
                setPage(1);
                setFilterRole(e.target.value);
              }}
            >
              <option value="">All roles</option>
              <option value="LEARNER">Learner</option>
              <option value="TEACHER">Teacher</option>
              <option value="PARENT">Parent</option>
              <option value="ADMIN">Admin</option>
            </SelectField>
          </label>
          <label className="block space-y-1 text-sm font-semibold">
            <span>Filter status</span>
            <SelectField
              value={filterStatus}
              onChange={(e) => {
                setPage(1);
                setFilterStatus(e.target.value);
              }}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="DISABLED">Disabled</option>
            </SelectField>
          </label>
          <Button type="submit">Search</Button>
        </form>

        {directoryError && <ErrorNote message={directoryError} onRetry={reload} />}
        {!directory && !directoryError && <Loading />}
        {directory && (
          <>
            <p className="text-sm">
              Showing {directory.users.length} of {directory.total} account{directory.total === 1 ? "" : "s"} (page{" "}
              {directory.page} of {directory.totalPages}).
            </p>
            {directory.users.length === 0 ? (
              <p className="text-sm">No matching accounts found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      <th className="py-2">Name</th>
                      <th>Identifier</th>
                      <th>Roles</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {directory.users.map((u) => {
                      const nextStatus = u.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
                      return (
                        <tr key={u.id} className="border-t border-glacier">
                          <td className="py-2 font-semibold">{u.displayName}</td>
                          <td>{u.email ?? u.schoolIssuedId ?? "—"}</td>
                          <td>{u.roles.join(", ")}</td>
                          <td>
                            {u.erasedAt ? "ERASED" : u.status}
                            {u.mustChangePassword && !u.erasedAt && " · Temp password"}
                          </td>
                          <td className="py-2">
                            {u.erasedAt ? (
                              <span className="text-xs">Erased {new Date(u.erasedAt).toLocaleDateString()}</span>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                {confirmStatusUserId === u.id ? (
                                  <>
                                    <button
                                      type="button"
                                      className="min-h-12 rounded-lg bg-racing px-3 text-xs font-semibold text-white"
                                      disabled={actionBusy}
                                      onClick={() => void toggleUserStatus(u.id, nextStatus)}
                                    >
                                      Confirm {nextStatus === "DISABLED" ? "deactivate" : "activate"}
                                    </button>
                                    <button
                                      type="button"
                                      className="min-h-12 rounded-lg border border-glacier px-3 text-xs font-semibold"
                                      disabled={actionBusy}
                                      onClick={() => setConfirmStatusUserId(null)}
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="min-h-12 rounded-lg border border-glacier px-3 text-xs font-semibold"
                                    onClick={() => setConfirmStatusUserId(u.id)}
                                  >
                                    {u.status === "ACTIVE" ? "Deactivate" : "Activate"}
                                  </button>
                                )}

                                {confirmEraseId === u.id ? (
                                  <>
                                    <button
                                      type="button"
                                      className="min-h-12 rounded-lg bg-crimson px-3 text-xs font-semibold text-white"
                                      disabled={actionBusy}
                                      onClick={() => void eraseUser(u.id)}
                                    >
                                      Confirm erase PII
                                    </button>
                                    <button
                                      type="button"
                                      className="min-h-12 rounded-lg border border-glacier px-3 text-xs font-semibold"
                                      disabled={actionBusy}
                                      onClick={() => setConfirmEraseId(null)}
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="min-h-12 rounded-lg border border-glacier px-3 text-xs font-semibold"
                                    onClick={() => setConfirmEraseId(u.id)}
                                  >
                                    Erase PII
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={directory.page}
              totalPages={directory.totalPages}
              total={directory.total}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
    </div>
  );
}
