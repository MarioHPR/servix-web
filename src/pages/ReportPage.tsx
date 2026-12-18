import { useApiData } from "../hooks/useApiData";
import { Button } from "../components/ui";
import type { Page } from "../types/navigation";
import { formatCurrency, formatDate, getCashMovements, getMovementKind } from "../services/api";

export default function ReportPage({ navigate }: { navigate: (page: Page) => void }) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const monthTitle = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    now,
  );
  const {
    data: movements,
    loading,
    error,
    reload,
  } = useApiData(`report-${year}-${month}`, () => getCashMovements(month, year));
  const entries = (movements ?? []).filter(
    (movement) => getMovementKind(movement.tipoMovimentacao) === "income",
  );
  const expenses = (movements ?? []).filter(
    (movement) => getMovementKind(movement.tipoMovimentacao) === "expense",
  );
  const incomeTotal = entries.reduce((total, movement) => total + Number(movement.valor), 0);
  const expenseTotal = expenses.reduce((total, movement) => total + Number(movement.valor), 0);
  const expensesByDescription = expenses.reduce<Record<string, number>>((groups, movement) => {
    groups[movement.descricao] = (groups[movement.descricao] ?? 0) + Number(movement.valor);
    return groups;
  }, {});
  const datePosition = new Date().toLocaleDateString("pt-BR");

  return (
    <main className="report">
      <Button variant="secondary" onClick={() => navigate("dashboard")}>
        ← Voltar à visão geral
      </Button>
      <header>
        <img src="/assets/ad872.png" alt="Mecânica dos Guri" />
        <h1>Relatório financeiro mensal</h1>
        <p>
          {monthTitle} · Posição em {datePosition}
        </p>
        <small>Resumo de caixa · valores recebidos e gastos pagos no período</small>
      </header>
      {error && (
        <div className="api-error" role="alert">
          <span>Não foi possível carregar o relatório: {error}</span>
          <Button variant="secondary" onClick={reload}>
            Tentar novamente
          </Button>
        </div>
      )}
      {loading ? (
        <p className="api-state" role="status">
          Carregando dados do caixa…
        </p>
      ) : (
        !error && (
          <>
            <div className="report-metrics">
              <section>
                <span>Entradas</span>
                <strong className="positive">{formatCurrency(incomeTotal)}</strong>
                <small>{entries.length} recebimentos</small>
              </section>
              <section>
                <span>Gastos</span>
                <strong className="negative">{formatCurrency(expenseTotal)}</strong>
                <small>{expenses.length} gastos</small>
              </section>
              <section>
                <span>Saldo do mês</span>
                <strong>{formatCurrency(incomeTotal - expenseTotal)}</strong>
                <small>Entradas − gastos</small>
              </section>
            </div>
            <ReportTable
              title="Gastos por descrição"
              rows={[
                ...Object.entries(expensesByDescription).map(([description, value]) => [
                  description,
                  formatCurrency(value),
                ]),
                ["Total de gastos", formatCurrency(expenseTotal)],
              ]}
            />
            <ReportTable
              title="Fechamento do período"
              rows={[
                [`Recebimentos · ${entries.length} entradas`, `+ ${formatCurrency(incomeTotal)}`],
                [`Gastos · ${expenses.length} saídas`, `− ${formatCurrency(expenseTotal)}`],
              ]}
            />
            <div className="report-total">
              <b>Saldo do mês</b>
              <strong>{formatCurrency(incomeTotal - expenseTotal)}</strong>
            </div>
            <section className="report-note">
              <h3>Como ler este relatório</h3>
              <p>
                Os valores são calculados a partir das movimentações retornadas pela API do caixa no
                período selecionado.
              </p>
              {movements?.length ? (
                <small>Último lançamento no período: {formatDate(movements[0].data)}</small>
              ) : null}
            </section>
          </>
        )
      )}
      <footer>
        <span>
          Mecânica dos Guri · Relatório gerencial
          <br />
          Valores obtidos dos lançamentos do caixa.
        </span>
        <span>1 / 1</span>
      </footer>
    </main>
  );
}

function ReportTable({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <section className="report-table">
      <h2>{title}</h2>
      {rows.map((row, index) => (
        <div className={index === rows.length - 1 ? "last" : ""} key={`${row[0]}-${index}`}>
          <span>{row[0]}</span>
          <strong>{row[1]}</strong>
        </div>
      ))}
    </section>
  );
}
