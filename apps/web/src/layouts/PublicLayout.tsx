import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { homeFor, useAuth } from "../features/auth/AuthContext";
import { Dropdown } from "../components/Dropdown";

const EXPLORE: [string, string][] = [
  ["/home#grades", "Browse grades and subjects"],
  ["/home#practice", "Try a practice question"],
  ["/home#roles", "Who it is for"],
];
const ABOUT: [string, string][] = [
  ["/about", "About the project"],
  ["/about#approach", "How learning works"],
  ["/about#safety", "Child safety and privacy"],
  ["/about#faq", "Common questions"],
];

/** Jumps to #section links; otherwise starts each new page at the top. */
function useScrollToSection() {
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash, key]);
}

const link = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center rounded-lg px-3 font-semibold ${isActive ? "bg-racing text-white" : "hover:underline"}`;

export function PublicLayout() {
  const { user } = useAuth();
  const { key } = useLocation();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [key]);
  useScrollToSection();

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:bg-surface focus:p-3">
        Skip to content
      </a>
      <header className="border-b-4 border-racing bg-glacier">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 p-3">
          <Link to="/home" className="mr-auto text-lg font-bold">
            Jifunze <span className="rounded-md bg-racing px-1.5 text-white">Quest</span>
          </Link>
          <button
            type="button"
            className="min-h-11 rounded-lg border-2 border-ink px-3 font-semibold md:hidden"
            aria-expanded={menu}
            aria-controls="site-menu"
            onClick={() => setMenu((m) => !m)}
          >
            {menu ? "Close" : "Menu"}
          </button>
          <nav
            id="site-menu"
            aria-label="Main"
            className={`${menu ? "flex" : "hidden"} w-full flex-col gap-1 md:flex md:w-auto md:flex-row md:items-center`}
          >
            <NavLink to="/home" className={link}>
              Home
            </NavLink>
            <Dropdown label="Explore" items={EXPLORE} />
            <Dropdown label="About" items={ABOUT} />
            <NavLink to="/contact" className={link}>
              Contact
            </NavLink>
            {user ? (
              <Link className="btn" to={homeFor(user.roles)}>
                My dashboard
              </Link>
            ) : (
              <Link className="btn" to="/auth/sign-in">
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t-4 border-glacier bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-4 p-5 text-sm">
          <p>
            <strong>Jifunze Quest</strong>
            <br />
            Learn. Play. Discover. Grow.
            <br />A project in development.
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
            {(
              [
                ["/home", "Home"],
                ["/about", "About"],
                ["/about#safety", "Privacy and safety"],
                ["/about#faq", "FAQ"],
                ["/contact", "Contact"],
                ["/auth/sign-in", "Sign in"],
              ] as const
            ).map(([to, text]) => (
              <Link key={to} className="underline" to={to}>
                {text}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
