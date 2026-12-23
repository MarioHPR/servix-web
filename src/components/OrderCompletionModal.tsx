import { useState } from "react";
import { useApiData } from "../hooks/useApiData";
import {
  formatCurrency,
  formatDate,
  formatTime,
  getServicePaymentBalance,
  type ServicePaymentRequest,
  type ServicePaymentResult,
} from "../services/api";
import { Button } from "./ui";

type PaymentCompletionStatus = "PAGO" | "PAGO_NAO_ENTREGUE";
type PendingAction = PaymentCompletionStatus | "AGUARDANDO_PAGAMENTO" | null;

export default function OrderCompletionModal({
  busy,
  currentStatus,
  error,
  scheduledDate,
  onComplete,
  onMarkAwaitingPayment,
  onClose,
  serviceId,
}: {
  busy: boolean;
  currentStatus: string;
  error: string | null;
  scheduledDate?: string | null;
  onComplete: (
    payment: ServicePaymentRequest,
    status: PaymentCompletionStatus,
  ) => Promise<ServicePaymentResult | void>;
  onMarkAwaitingPayment: () => Promise<void>;
  onClose: () => void;
  serviceId: number;
}) {
  const balanceRequest = useApiData(`service-payment-balance-${serviceId}`, () =>
    getServicePaymentBalance(serviceId),
  );
  const [paymentMethod, setPaymentMethod] = useState<ServicePaymentRequest["formaPagamento"]>("PIX");
  const [amountReceived, setAmountReceived] = useState("");
  const [balanceAfterPayment, setBalanceAfterPayment] = useState<number | null>(null);
  const [lastPayment, setLastPayment] = useState<ServicePaymentResult | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const balance = balanceAfterPayment ?? balanceRequest.data?.saldoDevedor ?? 0;
  const received = Number(amountReceived);
  const validAmount = amountReceived !== "" && Number.isFinite(received) && received > 0;
  const changePreview = Math.max(0, Math.round((received - balance) * 100) / 100);
  const remainingPreview = Math.max(0, Math.round((balance - received) * 100) / 100);
  const scheduledDateValue = scheduledDate ? new Date(scheduledDate) : null;
  const requiresScheduleConfirmation =
    scheduledDateValue !== null &&
    !Number.isNaN(scheduledDateValue.getTime()) &&
    scheduledDateValue.getTime() > Date.now();

  async function submitPayment(status: PaymentCompletionStatus) {
    if (!validAmount || balance <= 0) return;
    const result = await onComplete({
      formaPagamento: paymentMethod,
      valorRecebido: received,
    }, status);
    if (!result) return;

    setBalanceAfterPayment(result.saldoDevedor);
    setLastPayment(result);
    setAmountReceived("");
  }

  function requestPayment(status: PaymentCompletionStatus) {
    if (
      !validAmount ||
      balance <= 0 ||
      (status === "PAGO_NAO_ENTREGUE" && received < balance)
    ) {
      return;
    }
    if (requiresScheduleConfirmation) {
      setPendingAction(status);
      return;
    }
    void submitPayment(status);
  }

  function requestAwaitingPayment() {
    if (requiresScheduleConfirmation) {
      setPendingAction("AGUARDANDO_PAGAMENTO");
      return;
    }
    void onMarkAwaitingPayment();
  }

  function confirmScheduleChange() {
    const action = pendingAction;
    setPendingAction(null);
    if (action === "AGUARDANDO_PAGAMENTO") {
      void onMarkAwaitingPayment();
    } else if (action) {
      void submitPayment(action);
    }
  }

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
        aria-labelledby="complete-order-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          className="modal-close"
          type="button"
          aria-label="Fechar finalização"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
        <h2 id="complete-order-title">Finalizar ordem de serviço</h2>
        {balanceRequest.loading ? (
          <p role="status">Calculando saldo devedor…</p>
        ) : balanceRequest.error ? (
          <div className="api-error" role="alert">
            <span>Não foi possível consultar o saldo: {balanceRequest.error}</span>
            <Button variant="secondary" onClick={balanceRequest.reload}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <>
            <p>
              Saldo devedor: <strong>{formatCurrency(balance)}</strong>
            </p>
            <label className="field">
              <span>Forma de pagamento</span>
              <select
                value={paymentMethod}
                onChange={(event) =>
                  setPaymentMethod(event.target.value === "DINHEIRO" ? "DINHEIRO" : "PIX")
                }
                disabled={busy}
              >
                <option value="PIX">PIX</option>
                <option value="DINHEIRO">Dinheiro</option>
              </select>
            </label>
            <label className="field">
              <span>Valor recebido</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={amountReceived}
                onChange={(event) => setAmountReceived(event.target.value)}
                disabled={busy || balance <= 0}
                required
              />
            </label>
            <p>
              Troco: <strong>{formatCurrency(changePreview)}</strong>
              <br />
              Saldo após este pagamento: <strong>{formatCurrency(remainingPreview)}</strong>
            </p>
            {lastPayment && (
              <p role="status">
                Pagamento registrado. {lastPayment.saldoDevedor > 0
                  ? `Saldo restante: ${formatCurrency(lastPayment.saldoDevedor)}.`
                  : "Ordem quitada."}
              </p>
            )}
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            Não foi possível atualizar o status: {error}
          </p>
        )}
        <div className="form-actions order-completion-actions">
          <Button
            type="button"
            className="button--approve-budget"
            disabled={busy || balanceRequest.loading || Boolean(balanceRequest.error) || !validAmount || balance <= 0}
            onClick={() => requestPayment("PAGO")}
          >
            {busy ? "Registrando…" : "Registrar pagamento"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={
              busy ||
              balanceRequest.loading ||
              Boolean(balanceRequest.error) ||
              !validAmount ||
              balance <= 0 ||
              received < balance
            }
            onClick={() => requestPayment("PAGO_NAO_ENTREGUE")}
          >
            Pago e não entregue
          </Button>
          {!["AGUARDANDO_PAGAMENTO", "FINALIZADO_N_PAGO"].includes(currentStatus) && (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={requestAwaitingPayment}
            >
              Serviço finalizado e aguardando pagamento
            </Button>
          )}
          <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
        </div>
        {pendingAction && scheduledDateValue && (
          <div
            className="modal-backdrop order-completion-warning-backdrop"
            onMouseDown={() => setPendingAction(null)}
          >
            <section
              className="modal labor-cost-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="schedule-change-title"
              onMouseDown={(event) => event.stopPropagation()}
            >
              <h2 id="schedule-change-title">Antecipar a data da ordem?</h2>
              <p>
                Esta ordem está agendada para {formatDate(scheduledDate)} às {formatTime(scheduledDate)}.
              </p>
              <p>
                Ao concluir agora, a data da ordem será alterada para a data e hora atuais (
                {formatDate(new Date().toISOString())} às {formatTime(new Date().toISOString())}).
                O agendamento original será substituído.
              </p>
              <div className="form-actions order-completion-actions">
                <Button type="button" className="button--approve-budget" onClick={confirmScheduleChange}>
                  Confirmar alteração e continuar
                </Button>
                <Button type="button" variant="secondary" onClick={() => setPendingAction(null)}>
                  Voltar
                </Button>
              </div>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
