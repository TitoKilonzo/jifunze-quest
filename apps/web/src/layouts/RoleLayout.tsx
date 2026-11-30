import { Navigate, NavLink, Outlet, useNavigate } from "react-router-dom";
import type { Role } from "@jq/shared-types";
import { homeFor, useAuth } from "../features/auth/AuthContext";
import { Loading } from "../components/ui";

/** UX only. The API enforces the real permissions on every request. */
export function RoleLayout({ role, links }: { role: Role; links: [string, string][] }) {
  const { user, ready, signOut } = useAuth();
  const navigate = useNavigate();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/auth/sign-in" replace />;
  if (!user.roles.includes(role)) return <Navigate to={homeFor(user.roles)} replace />;
  return (
    <>
      <header className="border-b-4 border-racing bg-glacier text-ink">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-4 gap-y-1 p-4">
          <span className="text-lg font-bold">
            Jifunze <span className="rounded-md bg-racing px-1.5 text-white">Quest</span>
          </span>
          <nav className="flex flex-wrap gap-3">
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  isActive ? "rounded-lg bg-racing px-3 py-1 font-bold text-white" : "px-3 py-1 hover:underline"
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <span className="ml-auto">{user.displayName}</span>
          <button className="underline" onClick={() => void signOut().then(() => navigate("/auth/sign-in"))}>
            Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl p-4">
        <Outlet />
      </main>
    </>
  );
}
