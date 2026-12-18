import { useState, type FormEvent } from "react";
import { Button, Field } from "../components/ui";
import type { ModalContent, Page } from "../types/navigation";

export default function LoginPage({
  navigate,
  openModal,
  onLogin,
}: {
  navigate: (page: Page) => void;
  openModal: (content: ModalContent) => void;
  onLogin: (login: string, senha: string) => Promise<void>;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage("");
    try {
      await onLogin(login, senha);
      navigate("dashboard");
    } catch (error) {
      setErrorMessage(
        typeof error === "object" &&
          error !== null &&
          "response" in error &&
          error.response &&
          typeof error.response === "object" &&
          "status" in error.response &&
          error.response.status === 401
          ? "Usuário ou senha inválidos."
          : "Não foi possível acessar agora. Tente novamente.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-brand">
        <div className="login-signature">
          <img
            src="/assets/ad872.png"
            alt="Mecânica dos Guri — mecânica em geral, carros e caminhonetes"
          />
          <div className="login-product">
            <strong>Servix</strong>
            <span>fazendo a gestão da sua empresa</span>
          </div>
        </div>
        <div className="login-pitch">
          <span className="eyebrow">GESTÃO PARA SUA OFICINA</span>
          <h1>
            Menos papel.
            <br />
            Mais oficina.
          </h1>
          <p>
            Clientes e serviços no mesmo lugar.
            <br />
            Do primeiro atendimento à entrega do veículo.
          </p>
          <div>
            <span>01&nbsp; Cadastre o cliente</span>
            <span>02&nbsp; Registre o serviço</span>
          </div>
        </div>
        <small>MECÂNICA DOS GURI&nbsp; / &nbsp;FEITO PARA O DIA A DIA</small>
      </section>
      <section className="login-form-wrap">
        <form onSubmit={submit}>
          <header>
            <h2>Bem-vindo de volta</h2>
            <p>Acesse para cuidar da sua oficina.</p>
          </header>
          <Field
            label="Usuário"
            type="text"
            autoComplete="username"
            placeholder="Digite seu usuário"
            value={login}
            onChange={(event) => setLogin(event.target.value)}
            required
          />
          <label className="field password-field">
            <span>Senha</span>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Digite sua senha"
              autoComplete="current-password"
              value={senha}
              onChange={(event) => setSenha(event.target.value)}
              required
            />
            <button type="button" onClick={() => setShowPassword((value) => !value)}>
              <img src="/assets/2bc4e.svg" alt="Exibir senha" />
            </button>
          </label>
          <button
            type="button"
            className="forgot"
            onClick={() =>
              openModal({
                title: "Recuperar acesso",
                body: "Solicite a recuperação de acesso ao administrador da oficina. O login é exclusivo da equipe e não oferece cadastro público.",
              })
            }
          >
            Esqueci minha senha
          </button>
          {errorMessage && (
            <p className="login-error" role="alert">
              {errorMessage}
            </p>
          )}
          <Button type="submit" disabled={submitting}>
            {submitting ? "Acessando..." : "Entrar na oficina"}
          </Button>
          <p className="access-note">Precisa de acesso? Fale com o administrador.</p>
        </form>
      </section>
    </div>
  );
}
