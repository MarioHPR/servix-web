import { useState, type FormEvent } from "react";
import { Button, Field } from "./ui";
import type { ModalContent } from "../types/navigation";
import { createClient, getApiErrorMessage, type Client } from "../services/api";
import { formatCep, formatCpfCnpj, formatPhone, onlyDigits } from "../utils/clientFields";

export default function Modal({
  content,
  close,
  onQuickClientCreated,
}: {
  content: ModalContent;
  close: () => void;
  onQuickClientCreated: (client: Client) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cpfCnpj, setCpfCnpj] = useState("");
  const [cep, setCep] = useState("");
  const [phone, setPhone] = useState("");

  async function submitQuickClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);
    try {
      const client = await createClient({
        nome: String(form.get("nome")),
        celular: phone,
        cpfCnpj,
        email: String(form.get("email") || "").trim(),
        cep,
      });
      onQuickClientCreated(client);
      close();
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={close}>
      <section
        className={`modal ${content.quickClient ? "quick-client" : ""}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="modal-close" onClick={close}>
          ×
        </button>
        <h2>{content.title}</h2>
        {content.quickClient ? (
          <form onSubmit={submitQuickClient}>
            <p>
              Cadastro rápido para continuar o pedido.
              <br />
              Preencha só os dados essenciais.
            </p>
            <div className="quick-fields">
              <Field label="Nome completo *" name="nome" placeholder="Nome do cliente" required />
              <Field
                label="Celular *"
                name="celular"
                placeholder="(00) 00000-0000"
                value={formatPhone(phone)}
                maxLength={15}
                inputMode="numeric"
                onChange={(event) => setPhone(onlyDigits(event.target.value).slice(0, 11))}
                required
              />
              <Field
                label={`${cpfCnpj.length > 11 ? "CNPJ" : "CPF"} · opcional`}
                name="cpfCnpj"
                placeholder={cpfCnpj.length > 11 ? "00.000.000/0000-00" : "000.000.000-00"}
                value={formatCpfCnpj(cpfCnpj)}
                maxLength={18}
                inputMode="numeric"
                onChange={(event) => setCpfCnpj(onlyDigits(event.target.value).slice(0, 14))}
              />
              <Field
                label="E-mail · opcional"
                name="email"
                type="email"
                placeholder="cliente@exemplo.com"
                maxLength={100}
              />
            </div>
            <h3>Endereço</h3>
            <Field
              label="CEP · opcional"
              name="cep"
              placeholder="00000-000"
              value={formatCep(cep)}
              maxLength={9}
              inputMode="numeric"
              onChange={(event) => setCep(onlyDigits(event.target.value).slice(0, 8))}
            />
            <p>Rua e demais dados de endereço podem ser completados depois em Editar cadastro.</p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando…" : "Salvar e selecionar cliente"}
            </Button>
          </form>
        ) : (
          <>
            <p className="modal-body">{content.body}</p>
            <Button onClick={close}>Entendi</Button>
          </>
        )}
      </section>
    </div>
  );
}
