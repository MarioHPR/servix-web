import {
  createContext,
  useEffect,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { FormEvent } from "react";
import { api, type LoginResponse } from "../services/api";

interface AuthContextValue {
  authenticated: boolean;
  signIn: (login: string, senha: string) => Promise<void>;
  signOut: () => void;
}

interface ReauthenticateDetail {
  resolve: () => void;
  reject: (error: unknown) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getStoredToken() {
  const token = window.sessionStorage.getItem("servix-token");
  return token || null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(getStoredToken);
  const [reauthDetail, setReauthDetail] = useState<ReauthenticateDetail | null>(null);
  const [reauthLogin, setReauthLogin] = useState("");
  const [reauthSenha, setReauthSenha] = useState("");
  const [reauthError, setReauthError] = useState("");
  const [reauthSubmitting, setReauthSubmitting] = useState(false);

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
    function onReauthenticate(event: Event) {
      setReauthError("");
      setReauthSenha("");
      setReauthDetail((event as CustomEvent<ReauthenticateDetail>).detail);
    }
    window.addEventListener("servix:reauthenticate", onReauthenticate);
    return () => window.removeEventListener("servix:reauthenticate", onReauthenticate);
  }, []);

  async function submitReauthentication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reauthDetail) return;
    setReauthSubmitting(true);
    setReauthError("");
    try {
      const { data } = await api.post<LoginResponse>("/auth/revalidate", {
        login: reauthLogin,
        senha: reauthSenha,
      });
      window.sessionStorage.setItem("servix-token", data.token);
      window.sessionStorage.setItem("servix-token-expires-at", data.expiresAt);
      setToken(data.token);
      reauthDetail.resolve();
      setReauthDetail(null);
      setReauthLogin("");
      setReauthSenha("");
    } catch (error) {
      setReauthError(
        typeof error === "object" &&
          error !== null &&
          "response" in error &&
          error.response &&
          typeof error.response === "object" &&
          "status" in error.response &&
          error.response.status === 401
          ? "Usuário ou senha inválidos."
          : "Não foi possível revalidar o acesso.",
      );
    } finally {
      setReauthSubmitting(false);
    }
  }

  function cancelReauthentication() {
    reauthDetail?.reject(new Error("Revalidação cancelada."));
    setReauthDetail(null);
  }

  const value = useMemo(
    () => ({ authenticated: Boolean(token), signIn, signOut }),
    [token, signIn, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {reauthDetail && (
        <div className="modal-backdrop">
          <section className="modal" role="dialog" aria-modal="true">
            <button
              type="button"
              className="modal-close"
              onClick={cancelReauthentication}
              aria-label="Cancelar"
            >
              ×
            </button>
            <h2>Sessão expirada</h2>
            <form className="reauth-form" onSubmit={submitReauthentication}>
              <p className="modal-body">
                Confirme seu acesso para continuar nesta tela. Os dados preenchidos serão mantidos.
              </p>
              <label className="field">
                <span>Usuário</span>
                <input
                  type="text"
                  autoComplete="username"
                  value={reauthLogin}
                  onChange={(event) => setReauthLogin(event.target.value)}
                  required
                />
              </label>
              <label className="field password-field">
                <span>Senha</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={reauthSenha}
                  onChange={(event) => setReauthSenha(event.target.value)}
                  required
                />
              </label>
              {reauthError && (
                <p className="form-error" role="alert">
                  {reauthError}
                </p>
              )}
              <button
                type="submit"
                className="button button--primary"
                disabled={reauthSubmitting}
              >
                {reauthSubmitting ? "Revalidando…" : "Continuar"}
              </button>
            </form>
          </section>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth deve ser usado dentro de AuthProvider.");
  return context;
}
