import { useState, type FormEvent } from "react";
import { Button, Field } from "./ui";
import type { ModalContent } from "../types/navigation";
import { createClient, getApiErrorMessage, type Client } from "../services/api";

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

  async function submitQuickClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);
    try {
      const client = await createClient({
        nome: String(form.get("nome")),
        celular: String(form.get("celular")),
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
              <Field label="Celular *" name="celular" placeholder="(00) 00000-0000" required />
            </div>
            <p>CPF e endereço podem ser completados depois em Editar cadastro.</p>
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
