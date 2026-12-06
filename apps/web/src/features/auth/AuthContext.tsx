import { createContext, useContext, useEffect, useState } from "react";
import type { Role, SessionUser } from "@jq/shared-types";
import { api, ApiError, setCsrf } from "../../services/api";

interface Session {
  user: SessionUser;
  csrfToken: string;
}
interface Auth {
  user: SessionUser | null;
  ready: boolean;
  signIn(email: string, password: string): Promise<SessionUser>;
  signUp(displayName: string, email: string, password: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<SessionUser>;
  signOut(): Promise<void>;
}
const Ctx = createContext<Auth>(null!);
export const useAuth = () => useContext(Ctx);

export const homeFor = (roles: Role[]) =>
  roles.includes("ADMIN")
    ? "/admin/dashboard"
    : roles.includes("TEACHER")
      ? "/teacher/dashboard"
      : roles.includes("PARENT")
        ? "/parent/dashboard"
        : "/learner/dashboard";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const apply = (s: Session) => {
    setCsrf(s.csrfToken);
    setUser(s.user);
    return s.user;
  };

  useEffect(() => {
    api<Session>("/auth/me")
      .then(apply, (e: ApiError) => {
        if (e.status !== 401) console.warn(e.message);
      })
      .finally(() => setReady(true));
  }, []);

  const value: Auth = {
    user,
    ready,
    signIn: async (identifier, password) =>
      apply(await api<Session>("/auth/sign-in", { method: "POST", body: { identifier, password } })),
    signUp: async (displayName, email, password) => {
      await api<{ message: string }>("/auth/register", {
        method: "POST",
        body: { displayName, email, password, adultConfirmation: true },
      });
    },
    changePassword: async (currentPassword, newPassword) =>
      apply(
        await api<Session>("/auth/change-password", {
          method: "POST",
          body: { currentPassword, newPassword },
        }),
      ),
    signOut: async () => {
      await api("/auth/sign-out", { method: "POST" });
      // Nothing from the API is cached, but static files are cleared too so a shared device is left clean.
      navigator.serviceWorker?.controller?.postMessage("clear-caches");
      setCsrf("");
      setUser(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
