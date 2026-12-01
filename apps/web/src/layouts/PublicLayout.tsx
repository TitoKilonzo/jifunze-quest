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
  const { key, pathname } = useLocation();
  const isAuthPage = pathname === "/auth/sign-in" || pathname === "/auth/register";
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
          {isAuthPage ? (
            <span className="mr-auto text-lg font-bold">
              Jifunze <span className="rounded-md bg-racing px-1.5 text-white">Quest</span>
            </span>
          ) : (
            <>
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
                  <>
                    <Link className="btn" to="/auth/sign-in">
                      Sign in
                    </Link>
                    <Link className="btn" to="/auth/register">
                      Create account
                    </Link>
                  </>
                )}
              </nav>
            </>
          )}
        </div>
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className={`site-footer${isAuthPage ? " site-footer--minimal" : ""}`}>
        <div className="site-footer-inner">
          <div className="site-footer-main">
            <div className="site-footer-brand">
              <div>
                <p className="site-footer-logo">
                  Jifunze <span>Quest</span>
                </p>
                <p className="site-footer-tagline">Learn. Play. Discover. Grow.</p>
              </div>
              <p className="site-footer-description">A welcoming space for every learning journey.</p>
            </div>
            {!isAuthPage && (
              <>
                <nav aria-label="Explore Jifunze Quest" className="site-footer-nav">
                  <h2>Explore</h2>
                  <Link to="/home">Home</Link>
                  <Link to="/about">About the project</Link>
                  <Link to="/contact">Contact</Link>
                </nav>
                <nav aria-label="Your account" className="site-footer-nav">
                  <h2>Your account</h2>
                  <Link to="/auth/sign-in">Sign in</Link>
                  <Link to="/auth/register">Create an account</Link>
                  <Link to="/about#safety">Privacy and safety</Link>
                </nav>
              </>
            )}
          </div>
          <div className="site-footer-bottom">
            <span>© {new Date().getFullYear()} Jifunze Quest</span>
            {!isAuthPage && <Link to="/about#faq">Frequently asked questions</Link>}
          </div>
        </div>
      </footer>
    </div>
  );
}
