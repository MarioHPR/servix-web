import { Button } from "./ui";

export default function BudgetApprovalModal({
  budgetId,
  busy,
  error,
  onApprove,
  onClose,
}: {
  budgetId: number;
  busy: boolean;
  error: string | null;
  onApprove: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={() => {
        if (!busy) onClose();
      }}
    >
      <section
        className="modal labor-cost-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="approve-budget-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          className="modal-close"
          type="button"
          aria-label="Fechar confirmação"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
        <h2 id="approve-budget-title">Aprovar orçamento?</h2>
        <p>
          Confirma a aprovação do orçamento <strong>#{budgetId}</strong> e a alteração do status
          para <strong>Em andamento</strong>?
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="button--approve-budget"
            disabled={busy}
            onClick={onApprove}
          >
            {busy ? "Aprovando…" : "Aprovar orçamento"}
          </Button>
        </div>
      </section>
    </div>
  );
}
