import { useMemo, useState } from "react";
import { Button, Card, PageTitle, Status } from "../components/ui";
import { useApiData } from "../hooks/useApiData";
import { formatDate, getAgenda, getServiceStatusLabel, type AgendaItem } from "../services/api";

const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(date);
}

function itemType(item: AgendaItem): "order" | "budget" {
  return item.tipoServico === "ORCAMENTO" ? "budget" : "order";
}

export default function AgendaPage() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const monthStart = dateKey(month);
  const {
    data: items,
    loading,
    error,
    reload,
  } = useApiData(`agenda-${monthStart}`, () => getAgenda(monthStart));
  const today = dateKey(new Date());
  const dayItems = useMemo(() => {
    const grouped = new Map<string, AgendaItem[]>();
    for (const item of items ?? []) {
      const key = item.data.slice(0, 10);
      grouped.set(key, [...(grouped.get(key) ?? []), item]);
    }
    return grouped;
  }, [items]);
  const offset = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: cellCount }, (_, index) => {
    const day = index - offset + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });
  const selectedItems = dayItems.get(selectedDate) ?? [];
  const openCount = (items ?? []).filter((item) => itemType(item) === "order").length;
  const futureCount = (items ?? []).filter((item) => itemType(item) === "budget").length;

  function changeMonth(amount: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + amount, 1);
    setMonth(next);
    setSelectedDate(dateKey(next));
  }

  function goToCurrentMonth() {
    const now = new Date();
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(dateKey(now));
  }

  return (
    <>
      <PageTitle title="Agenda" subtitle="Ordens em aberto e orçamentos futuros da oficina." />
      <div className="agenda-summary" aria-label="Resumo do mês">
        <Card className="agenda-summary-card">
          <span>Ordens em aberto</span>
          <strong>{loading ? "—" : openCount}</strong>
          <small>inclui ordens vencidas ainda não concluídas</small>
        </Card>
        <Card className="agenda-summary-card agenda-summary-future">
          <span>Orçamentos futuros</span>
          <strong>{loading ? "—" : futureCount}</strong>
          <small>orçamentos abertos com data a partir de hoje</small>
        </Card>
      </div>
      <section className="agenda-layout">
        <Card className="agenda-calendar">
          <header className="agenda-calendar-header">
            <div>
              <h2>{monthLabel(month)}</h2>
              <p>Selecione um dia para ver os serviços agendados.</p>
            </div>
            <div className="agenda-calendar-actions">
              <Button variant="secondary" onClick={goToCurrentMonth}>
                Hoje
              </Button>
              <button type="button" aria-label="Mês anterior" onClick={() => changeMonth(-1)}>
                ‹
              </button>
              <button type="button" aria-label="Próximo mês" onClick={() => changeMonth(1)}>
                ›
              </button>
            </div>
          </header>
          {loading && (
            <p className="agenda-message" role="status">
              Carregando agenda…
            </p>
          )}
          {error && (
            <div className="api-error agenda-error" role="alert">
              <span>Não foi possível carregar a agenda: {error}</span>
              <Button variant="secondary" onClick={reload}>
                Tentar novamente
              </Button>
            </div>
          )}
          {!loading && !error && (
            <div className="agenda-grid" role="grid" aria-label={`Agenda de ${monthLabel(month)}`}>
              {weekdays.map((weekday) => (
                <div className="agenda-weekday" role="columnheader" key={weekday}>
                  {weekday}
                </div>
              ))}
              {cells.map((day, index) => {
                if (day === null)
                  return (
                    <div
                      className="agenda-day agenda-day-empty"
                      role="gridcell"
                      key={`empty-${index}`}
                    />
                  );
                const key = dateKey(new Date(month.getFullYear(), month.getMonth(), day));
                const dateItems = dayItems.get(key) ?? [];
                const orders = dateItems.filter((item) => itemType(item) === "order").length;
                const budgets = dateItems.length - orders;
                return (
                  <button
                    className={`agenda-day ${selectedDate === key ? "selected" : ""} ${today === key ? "today" : ""}`}
                    type="button"
                    role="gridcell"
                    aria-label={`${day} ${monthLabel(month)}: ${orders} ordens em aberto, ${budgets} orçamentos futuros`}
                    aria-pressed={selectedDate === key}
                    key={key}
                    onClick={() => setSelectedDate(key)}
                  >
                    <span className="agenda-day-number">{day}</span>
                    <span className="agenda-day-counts">
                      {orders > 0 && (
                        <span className="agenda-count agenda-count-order">
                          {orders} aberto{orders === 1 ? "" : "s"}
                        </span>
                      )}
                      {budgets > 0 && (
                        <span className="agenda-count agenda-count-budget">
                          {budgets} futuro{budgets === 1 ? "" : "s"}
                        </span>
                      )}
                      {orders === 0 && budgets === 0 && <span className="agenda-no-items">—</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <footer className="agenda-legend">
            <span>
              <i className="agenda-legend-dot agenda-count-order" /> Ordem em aberto
            </span>
            <span>
              <i className="agenda-legend-dot agenda-count-budget" /> Orçamento futuro
            </span>
          </footer>
        </Card>
        <Card className="agenda-details">
          <header>
            <span className="agenda-detail-label">DIA SELECIONADO</span>
            <h2>{formatDate(`${selectedDate}T00:00:00`)}</h2>
            <p>
              {selectedItems.length} serviço{selectedItems.length === 1 ? "" : "s"} na agenda
            </p>
          </header>
          {loading && <p className="agenda-message">Carregando serviços…</p>}
          {!loading && !error && selectedItems.length === 0 && (
            <div className="agenda-empty">
              <span aria-hidden="true">▦</span>
              <b>Nenhum serviço neste dia</b>
              <p>As ordens em aberto e os orçamentos futuros aparecerão aqui.</p>
            </div>
          )}
          {!loading && !error && selectedItems.length > 0 && (
            <div className="agenda-event-list">
              {selectedItems.map((item) => (
                <article className={`agenda-event ${itemType(item)}`} key={item.idServico}>
                  <div className="agenda-event-top">
                    {item.data.slice(11, 16) !== "00:00" && (
                      <time>{item.data.slice(11, 16)}</time>
                    )}
                    <span className={`agenda-event-type ${itemType(item)}`}>
                      {itemType(item) === "order" ? "Ordem em aberto" : "Orçamento futuro"}
                    </span>
                  </div>
                  <b>{item.clienteNome || "Cliente não informado"}</b>
                  <span>{item.veiculoDescricao || "Veículo não informado"}</span>
                  <span>{item.descricao || "Serviço sem descrição"}</span>
                  <Status>
                    {getServiceStatusLabel({
                      status: { codigo: item.statusCodigo, descricao: item.statusDescricao },
                    })}
                  </Status>
                </article>
              ))}
            </div>
          )}
        </Card>
      </section>
    </>
  );
}
