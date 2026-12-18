import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, type LoginResponse } from "../services/api";

interface AuthContextValue {
  authenticated: boolean;
  signIn: (login: string, senha: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getStoredToken() {
  const token = window.sessionStorage.getItem("servix-token");
  const expiresAt = Date.parse(window.sessionStorage.getItem("servix-token-expires-at") ?? "");
  if (!token || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    window.sessionStorage.removeItem("servix-token");
    window.sessionStorage.removeItem("servix-token-expires-at");
    return null;
  }
  return token;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(getStoredToken);

  const signOut = useCallback(() => {
    window.sessionStorage.removeItem("servix-token");
    window.sessionStorage.removeItem("servix-token-expires-at");
    setToken(null);
  }, []);

  const signIn = useCallback(async (login: string, senha: string) => {
    const { data } = await api.post<LoginResponse>("/auth/login", { login, senha });
    window.sessionStorage.setItem("servix-token", data.token);
    window.sessionStorage.setItem("servix-token-expires-at", data.expiresAt);
    setToken(data.token);
  }, []);

  useEffect(() => {
    window.addEventListener("servix:unauthorized", signOut);
    return () => window.removeEventListener("servix:unauthorized", signOut);
  }, [signOut]);

  const value = useMemo(
    () => ({ authenticated: Boolean(token), signIn, signOut }),
    [token, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth deve ser usado dentro de AuthProvider.");
  return context;
}
