/**
 * Auth context provider for the Apex Sports Intelligence site.
 *
 * Provides useAuth() hook for components to access the current user,
 * login/signup/logout functions, and auth state.
 *
 * Must be used within a <AuthProvider> (wrapped in __root.tsx).
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  login as loginFn,
  signup as signupFn,
  logout as logoutFn,
  getCurrentUser,
  type User,
  type Team,
} from "~/lib/auth";

interface AuthState {
  user: User | null;
  teams: Team[];
  loading: boolean;
  error: string | null;
}

interface AuthActions {
  login: (email: string, password: string) => Promise<boolean>;
  signup: (email: string, password: string, name: string, teamName?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
}

type AuthContextType = AuthState & AuthActions;

const AuthContext = createContext<AuthContextType | null>(null);

// Cookie helpers for the client side
function setCookie(name: string, value: string, days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  document.cookie = `${name}=${value}; path=/; expires=${d.toUTCString()}; SameSite=Lax`;
}

function deleteCookie(name: string) {
  document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    teams: [],
    loading: true,
    error: null,
  });

  // Check for existing session on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const result = await getCurrentUser();
        if (result.ok && result.user) {
          setState({
            user: result.user,
            teams: result.teams || [],
            loading: false,
            error: null,
          });
        } else {
          setState({ user: null, teams: [], loading: false, error: null });
        }
      } catch {
        setState({ user: null, teams: [], loading: false, error: null });
      }
    };
    checkAuth();
  }, []);

  const clearError = () => setState((s) => ({ ...s, error: null }));

  const login = async (email: string, password: string): Promise<boolean> => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const result = await loginFn({ email, password });
      if (result.ok && result.user) {
        // Set cookie on client side (the server function returns the token)
        if (result.token) {
          setCookie("session_token", result.token, 7);
        }
        setState({
          user: result.user,
          teams: result.teams || [],
          loading: false,
          error: null,
        });
        return true;
      } else {
        setState((s) => ({ ...s, loading: false, error: result.error || "Login failed." }));
        return false;
      }
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: "An unexpected error occurred." }));
      return false;
    }
  };

  const signup = async (
    email: string,
    password: string,
    name: string,
    teamName?: string,
  ): Promise<boolean> => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const result = await signupFn({ email, password, name, teamName });
      if (result.ok && result.user) {
        if (result.token) {
          setCookie("session_token", result.token, 7);
        }
        setState({
          user: result.user,
          teams: result.teams || [],
          loading: false,
          error: null,
        });
        return true;
      } else {
        setState((s) => ({ ...s, loading: false, error: result.error || "Signup failed." }));
        return false;
      }
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: "An unexpected error occurred." }));
      return false;
    }
  };

  const logout = async () => {
    try {
      await logoutFn();
    } catch {
      // Proceed with client-side logout anyway
    }
    deleteCookie("session_token");
    setState({ user: null, teams: [], loading: false, error: null });
  };

  return (
    <AuthContext.Provider
      value={{ ...state, login, signup, logout, clearError }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}