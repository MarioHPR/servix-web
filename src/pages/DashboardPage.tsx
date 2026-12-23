import { useState, type FormEvent } from "react";
import type { Page } from "../types/navigation";
import { Button, Card, PageTitle, Status } from "../components/ui";
import { useApiData } from "../hooks/useApiData";
import {
  createCashMovement,
  formatCurrency,
  formatDate,
  formatTime,
  getApiErrorMessage,
  getCashMovements,
  getMovementKind,
  getServiceStatusLabel,
  getServices,
  toLocalDateTime,
  type Service,
} from "../services/api";

function getServiceTotal(service: Service): number {
  return (
    Number(service.valorMaoDeObra || 0) +
    (service.itensServico ?? []).reduce((total, item) => total + Number(item.valorTotal || 0), 0)
  );
}

export default function DashboardPage({ navigate }: { navigate: (page: Page) => void }) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    now,
  );
  const monthTitle = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  const cashKey = `cash-${year}-${month}`;
  const cash = useApiData(cashKey, () => getCashMovements(month, year));
  const serviceData = useApiData("dashboard-services", getServices);
  const [movementType, setMovementType] = useState<"ENTRADA" | "SAIDA">("ENTRADA");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [movementDate, setMovementDate] = useState(() => {
    const pad = (part: number) => String(part).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const movements = cash.data ?? [];
  const income = movements
    .filter((movement) => getMovementKind(movement.tipoMovimentacao) === "income")
    .reduce((total, movement) => total + Number(movement.valor), 0);
  const expenses = movements
    .filter((movement) => getMovementKind(movement.tipoMovimentacao) === "expense")
    .reduce((total, movement) => total + Number(movement.valor), 0);
  const sortedMovements = [...movements].sort(
    (a, b) => new Date(b.data).getTime() - new Date(a.data).getTime(),
  );

  async function submitMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await createCashMovement({
        valor: Number(amount),
        descricao: description.trim(),
        data: toLocalDateTime(new Date(movementDate)),
        tipoMovimentacao: movementType,
      });
      setAmount("");
      setDescription("");
      cash.reload();
    } catch (cause) {
      setFormError(getApiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageTitle
        title="Visão geral"
        subtitle="Entradas e gastos atualizam o saldo a cada lançamento."
        action={
          <div className="title-actions">
            <Button variant="secondary" disabled>
              {monthTitle}
            </Button>
            <Button variant="secondary" onClick={() => navigate("report")}>
              Relatório financeiro
            </Button>
            <Button onClick={() => navigate("new-service")}>＋ Nova ordem</Button>
          </div>
        }
      />
      {cash.error && (
        <div className="api-error" role="alert">
          <span>Não foi possível carregar o caixa: {cash.error}</span>
          <Button variant="secondary" onClick={cash.reload}>
            Tentar novamente
          </Button>
        </div>
      )}
      <div className="metrics">
        <Card>
          <span>Entradas do mês</span>
          <strong className="positive">
            {cash.loading || cash.error ? "—" : formatCurrency(income)}
          </strong>
          <small>
            {cash.error
              ? "Dados indisponíveis"
              : `${movements.filter((item) => getMovementKind(item.tipoMovimentacao) === "income").length} recebimentos registrados`}
          </small>
        </Card>
        <Card>
          <span>Gastos do mês</span>
          <strong className="negative">
            {cash.loading || cash.error ? "—" : formatCurrency(expenses)}
          </strong>
          <small>
            {cash.error
              ? "Dados indisponíveis"
              : `${movements.filter((item) => getMovementKind(item.tipoMovimentacao) === "expense").length} gastos registrados`}
          </small>
        </Card>
        <Card className="balance">
          <span>Saldo do mês</span>
          <strong>{cash.loading || cash.error ? "—" : formatCurrency(income - expenses)}</strong>
          <small>Entradas − gastos</small>
        </Card>
      </div>
      <div className="dashboard-grid">
        <Card className="movements">
          <div className="card-title">
            <div>
              <h2>Movimentações do mês</h2>
              <p>
                {movements.length} lançamentos · {monthTitle}
              </p>
            </div>
          </div>
          {cash.loading ? (
            <p className="api-state" role="status">
              Carregando movimentações…
            </p>
          ) : movements.length ? (
            <div className="mini-table" role="table" aria-label="Movimentações financeiras do mês">
              <div className="mini-table-header" role="row">
                <span role="columnheader">Data e hora</span>
                <span role="columnheader">Descrição</span>
                <span role="columnheader">Tipo</span>
                <span role="columnheader">Valor</span>
              </div>
              {sortedMovements.map((movement, index) => {
                const isIncome = getMovementKind(movement.tipoMovimentacao) === "income";
                const [description, ...details] = movement.descricao
                  .split("|")
                  .map((part) => part.trim());
                return (
                  <div key={`${movement.data}-${movement.descricao}-${index}`} role="row">
                    <span className="movement-date" role="cell">
                      <strong>{formatDate(movement.data)}</strong>
                      <small>{formatTime(movement.data)}</small>
                    </span>
                    <span className="movement-description" role="cell">
                      <strong>{description}</strong>
                      {details.map((detail, detailIndex) => (
                        <small key={`${detail}-${detailIndex}`}>{detail}</small>
                      ))}
                    </span>
                    <span role="cell">{isIncome ? "Entrada" : "Saída"}</span>
                    <span className={isIncome ? "positive" : "negative"} role="cell">
                      {isIncome ? "+" : "−"} {formatCurrency(Number(movement.valor))}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : !cash.error ? (
            <p className="api-state">Nenhuma movimentação registrada neste mês.</p>
          ) : null}
          <footer>
            <b>Saldo do mês = tudo que entrou − tudo que saiu.</b>
            <span>O resumo considera as movimentações retornadas pela API para este período.</span>
          </footer>
        </Card>
        <Card className="new-entry">
          <h2>Novo lançamento</h2>
          <div className="segmented">
            <button
              type="button"
              className={movementType === "ENTRADA" ? "active" : ""}
              onClick={() => setMovementType("ENTRADA")}
            >
              Entrada
            </button>
            <button
              type="button"
              className={movementType === "SAIDA" ? "active" : ""}
              onClick={() => setMovementType("SAIDA")}
            >
              Gasto
            </button>
          </div>
          <form onSubmit={submitMovement}>
            <label>
              Valor *
              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="R$ 0,00"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
              />
            </label>
            <label>
              Descrição *
              <input
                placeholder="Ex.: pagamento de serviço"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
              />
            </label>
            <label>
              Data *
              <input
                type="datetime-local"
                value={movementDate}
                onChange={(event) => setMovementDate(event.target.value)}
                required
              />
            </label>
            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando…" : "Adicionar lançamento"}
            </Button>
          </form>
          <small>O resumo atualiza após o registro no caixa.</small>
        </Card>
      </div>
      <Card className="recent-services">
        <div className="card-title">
          <h2>Últimas ordens de serviço</h2>
          <button onClick={() => navigate("services")}>Ver todas as ordens&nbsp; →</button>
        </div>
        {serviceData.error && (
          <div className="api-error" role="alert">
            <span>Não foi possível carregar os serviços: {serviceData.error}</span>
            <Button variant="secondary" onClick={serviceData.reload}>
              Tentar novamente
            </Button>
          </div>
        )}
        {serviceData.loading ? (
          <p className="api-state" role="status">
            Carregando serviços…
          </p>
        ) : (
          !serviceData.error && (
            <>
              <div className="service-table table">
                <div className="table-head">
                  <span>CLIENTE / VEÍCULO</span>
                  <span>SERVIÇO</span>
                  <span>STATUS</span>
                  <span>VALOR</span>
                  <span>DATA</span>
                </div>
                {[...(serviceData.data ?? [])]
                  .filter((service) => service.tipoServico !== "ORCAMENTO")
                  .sort(
                    (a, b) =>
                      new Date(b.dataOrdem ?? b.dataOrcamento ?? 0).getTime() -
                      new Date(a.dataOrdem ?? a.dataOrcamento ?? 0).getTime(),
                  )
                  .slice(0, 6)
                  .map((service) => (
                    <div className="table-row" key={service.idServico}>
                      <span>
                        <b>{service.cliente?.nome ?? "—"}</b>
                        <small>
                          {service.veiculo?.marca} {service.veiculo?.modelo} ·{" "}
                          {service.veiculo?.placa || "Sem placa"}
                        </small>
                      </span>
                      <span>
                        {service.tipoServico === "ORDEM"
                          ? service.itensServico?.[0]?.descricao || "—"
                          : service.tipoServico || service.itensServico?.[0]?.descricao || "—"}
                      </span>
                      <span>
                        <Status>{getServiceStatusLabel(service)}</Status>
                      </span>
                      <strong>{formatCurrency(getServiceTotal(service))}</strong>
                      <span>{formatDate(service.dataOrdem ?? service.dataOrcamento)}</span>
                    </div>
                  ))}
              </div>
              <footer>
                {(serviceData.data ?? []).some((service) => service.tipoServico !== "ORCAMENTO")
                  ? `Mostrando até ${Math.min((serviceData.data ?? []).filter((service) => service.tipoServico !== "ORCAMENTO").length, 6)} ordens recentes`
                  : "Nenhuma ordem de serviço cadastrada"}
              </footer>
            </>
          )
        )}
      </Card>
    </>
  );
}
