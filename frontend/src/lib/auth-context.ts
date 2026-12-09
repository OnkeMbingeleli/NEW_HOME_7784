import { createContext, useContext, type ReactNode } from "react";
import type { AppRole, CodetaUser } from "@/lib/auth.functions";

export type AuthContextValue = {
  user: CodetaUser | null;
  loading: boolean;
  roles: AppRole[];
  isStaff: boolean;
  isAdmin: boolean;
  isMasterKey: boolean;
  roleLoadError: string | null;
  refresh: () => Promise<CodetaUser | null>;
  signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

export type AuthProviderProps = { children: ReactNode };
