import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getCurrentUser,
  signOut as signOutFunction,
  type AppRole,
  type CodetaUser,
} from "@/lib/auth.functions";

type AuthContextValue = {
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

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CodetaUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleLoadError, setRoleLoadError] = useState<string | null>(null);
  const getCurrent = useServerFn(getCurrentUser);
  const endSession = useServerFn(signOutFunction);

  const refresh = useCallback(async () => {
    setLoading(true);
    setRoleLoadError(null);
    try {
      const current = await getCurrent();
      setUser(current);
      return current;
    } catch (reason) {
      setUser(null);
      setRoleLoadError(reason instanceof Error ? reason.message : "Could not load your account.");
      return null;
    } finally {
      setLoading(false);
    }
  }, [getCurrent]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await endSession();
    setUser(null);
  }, [endSession]);

  const roles = user?.roles ?? [];
  const isMasterKey = roles.includes("master_key");
  const isAdmin = isMasterKey || roles.includes("super_admin");
  const isStaff = isAdmin || roles.includes("management");

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        roles,
        isStaff,
        isAdmin,
        isMasterKey,
        roleLoadError,
        refresh,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
