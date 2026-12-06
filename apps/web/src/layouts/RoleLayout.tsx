import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import type { Role } from "@jq/shared-types";
import { homeFor, useAuth } from "../features/auth/AuthContext";
import { Loading } from "../components/ui";

const icons: Record<string, ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="2" />
      <rect x="13" y="3" width="8" height="5" rx="2" />
      <rect x="13" y="10" width="8" height="11" rx="2" />
      <rect x="3" y="13" width="8" height="8" rx="2" />
    </>
  ),
  curriculum: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z" />
      <path d="M4 5.5v13A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 10h8" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20zM16 4.8a3.5 3.5 0 0 1 0 6.4M18 14a5.5 5.5 0 0 1 3.5 5.1V20" />
    </>
  ),
  ai: (
    <>
      <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />
    </>
  ),
  analytics: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      <path d="m3 7 6-4 6 6 6-5" />
    </>
  ),
  progress: (
    <>
      <path d="M20 11a8 8 0 1 1-2.3-5.7L20 7.5" />
      <path d="M20 3v4.5h-4.5M12 7v5l3 2" />
    </>
  ),
  quests: (
    <>
      <path d="M12 3 14.8 8.7 21 9.6l-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z" />
    </>
  ),
  subjects: (
    <>
      <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21zM4 4.5v14A2.5 2.5 0 0 1 6.5 16H20" />
      <path d="M8 6h8M8 9h8" />
    </>
  ),
  practice: (
    <>
      <path d="m9 12 2 2 4-4M7 3h10a2 2 0 0 1 2 2v14l-2-1-2 1-2-1-2 1-2-1-2 1V5a2 2 0 0 1 2-2z" />
    </>
  ),
  achievements: (
    <>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4" />
    </>
  ),
  classrooms: (
    <>
      <path d="M3 21V7l9-4 9 4v14M3 10h18M8 21v-6h8v6" />
      <path d="M7 7h.01M12 7h.01M17 7h.01" />
    </>
  ),
  assignments: (
    <>
      <path d="M8 4H5a2 2 0 0 0-2 2v14h18V6a2 2 0 0 0-2-2h-3M8 3h8v4H8zM7 12h10M7 16h7" />
    </>
  ),
  reports: (
    <>
      <path d="M4 20V4M4 20h17M8 16v-4M13 16V7M18 16v-7" />
    </>
  ),
  notifications: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  "reviewed assessments": (
    <>
      <path d="m5 12 4 4L19 6M12 3a9 9 0 1 0 9 9" />
    </>
  ),
  "content approval": (
    <>
      <path d="m5 12 4 4L19 6M4 5h16v14H4z" />
    </>
  ),
  "ai management": (
    <>
      <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    </>
  ),
  "media library": (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="m21 15-5-5-7 7" />
    </>
  ),
  "my children": (
    <>
      <circle cx="8" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M2.5 20v-1a5.5 5.5 0 0 1 11 0v1zM14 15a4.5 4.5 0 0 1 7.5 3.3V20h-6" />
    </>
  ),
};

function NavigationIcon({ label }: { label: string }) {
  return (
    <svg
      className="role-nav-icon"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      {icons[label.toLowerCase()] ?? icons.dashboard}
    </svg>
  );
}

/** UX only. The API enforces the real permissions on every request. */
export function RoleLayout({ role, links }: { role: Role; links: [string, string][] }) {
  const { user, ready, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/auth/sign-in" replace />;
  if (user.mustChangePassword) return <Navigate to="/auth/change-password" replace />;
  if (!user.roles.includes(role)) return <Navigate to={homeFor(user.roles)} replace />;

  const initials = user.displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
  const activeLink = links.find(([to]) => pathname === to || pathname.startsWith(`${to}/`));
  const pageTitle = pathname.endsWith("/dashboard") ? "Dashboard" : (activeLink?.[1] ?? "Dashboard");
  const notificationsLink = links.find(([, label]) => label.toLowerCase() === "notifications");
  const workspaceCaption: Record<Role, string> = {
    LEARNER: "YOUR LEARNING SPACE",
    TEACHER: "TEACHER WORKSPACE",
    PARENT: "FAMILY SPACE",
    ADMIN: "ADMINISTRATION",
  };

  return (
    <div className="role-shell">
      <a href="#role-main" className="role-skip-link">
        Skip to content
      </a>
      {menuOpen && <div className="role-drawer-backdrop" aria-hidden="true" onClick={() => setMenuOpen(false)} />}
      <aside id="role-navigation" className={`role-sidebar${menuOpen ? " is-open" : ""}`}>
        <Link className="role-brand" to={homeFor(user.roles)} onClick={() => setMenuOpen(false)}>
          <img src="/logo-mark.svg" alt="" width="32" height="32" />
          Jifunze <span>Quest</span>
        </Link>
        <p className="role-sidebar-caption">{workspaceCaption[role]}</p>
        <nav className="role-nav" aria-label="Dashboard">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `role-nav-link${isActive || (to === "/admin/curriculum" && pathname === "/admin/dashboard") ? " is-active" : ""}`
              }
              onClick={() => setMenuOpen(false)}
            >
              <NavigationIcon label={label} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="role-sidebar-footer">
          <span className="role-sidebar-footer-mark" aria-hidden="true">
            ✦
          </span>
          <span>Learn. Play. Discover. Grow.</span>
        </div>
      </aside>
      <div className="role-main-column">
        <header className="role-header">
          <div className="role-header-inner">
            <button
              type="button"
              className="role-menu-toggle"
              aria-expanded={menuOpen}
              aria-controls="role-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="2"
              >
                {menuOpen ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
              <span className="sr-only">{menuOpen ? "Close navigation" : "Open navigation"}</span>
            </button>
            <div className="role-page-heading">
              <h1>{pageTitle}</h1>
              <p>{role.charAt(0) + role.slice(1).toLowerCase()} workspace</p>
            </div>
            <div className="role-account">
              {notificationsLink && (
                <Link
                  className="role-notifications-link"
                  to={notificationsLink[0]}
                  aria-label="Notifications"
                  title="Notifications"
                >
                  <NavigationIcon label="notifications" />
                </Link>
              )}
              <span className="role-user-name">
                <span className="role-user-avatar" aria-hidden="true">
                  {initials}
                </span>
                <span className="role-user-details">
                  <strong>{user.displayName}</strong>
                  <small>{role.charAt(0) + role.slice(1).toLowerCase()}</small>
                </span>
              </span>
              <button
                type="button"
                className="role-sign-out"
                onClick={() => void signOut().then(() => navigate("/auth/sign-in"))}
              >
                Sign out
              </button>
            </div>
          </div>
        </header>
        <main id="role-main" className="role-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
