import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { homeFor, useAuth } from "../features/auth/AuthContext";

/** Jumps to #section links; otherwise starts each new page at the top. */
function useScrollToSection() {
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash, key]);
}

const link = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-12 items-center rounded-lg px-3 font-semibold ${isActive ? "bg-racing text-white" : "hover:underline"}`;

export function PublicLayout() {
  const { user } = useAuth();
  const { key, pathname } = useLocation();
  const isAuthPage = pathname.startsWith("/auth/");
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
              <img className="mr-2 inline-block align-middle" src="/logo-mark.svg" alt="" width="32" height="32" />
              Jifunze <span className="rounded-md bg-racing px-1.5 text-white">Quest</span>
            </span>
          ) : (
            <>
              <Link to="/home" className="mr-auto text-lg font-bold">
                <img className="mr-2 inline-block align-middle" src="/logo-mark.svg" alt="" width="32" height="32" />
                Jifunze <span className="rounded-md bg-racing px-1.5 text-white">Quest</span>
              </Link>
              <button
                type="button"
                className="min-h-12 rounded-lg border-2 border-ink px-3 font-semibold md:hidden"
                aria-expanded={menu}
                aria-controls="site-menu"
                onClick={() => setMenu((m) => !m)}
              >
                {menu ? "Close" : "Menu"}
              </button>
              <nav
                id="site-menu"
                aria-label="Main"
                className={`${menu ? "ml-auto flex w-3/4 max-w-sm" : "hidden"} flex-col gap-1 md:ml-0 md:flex md:w-auto md:flex-row md:items-center`}
              >
                <NavLink to="/home" className={link}>
                  Home
                </NavLink>
                <NavLink to="/about" className={link}>
                  About
                </NavLink>
                <NavLink to="/faq" className={link}>
                  FAQ
                </NavLink>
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
                  <img className="mr-2 inline-block align-middle" src="/logo-mark.svg" alt="" width="32" height="32" />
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
                  <Link to="/about">About</Link>
                  <Link to="/faq">Frequently asked questions</Link>
                  <Link to="/contact">Contact</Link>
                </nav>
                <nav aria-label="Your account and policies" className="site-footer-nav">
                  <h2>Account &amp; Policies</h2>
                  <Link to="/auth/sign-in">Sign in</Link>
                  <Link to="/auth/register">Create an account</Link>
                  <Link to="/privacy">Privacy Policy</Link>
                  <Link to="/terms">Terms of Service</Link>
                </nav>
              </>
            )}
          </div>
          <div className="site-footer-bottom">
            <span>© {new Date().getFullYear()} Jifunze Quest</span>
            {!isAuthPage && (
              <div className="flex flex-wrap gap-4">
                <Link to="/privacy">Privacy</Link>
                <Link to="/terms">Terms</Link>
                <Link to="/faq">FAQ</Link>
              </div>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
