import { useState } from "react";
import type { Page } from "../types/navigation";
import { Button, Card, PageTitle, Status } from "../components/ui";
import { formatCpfCnpj, onlyDigits } from "../utils/clientFields";
import BudgetApprovalModal from "../components/BudgetApprovalModal";
import { useApiData } from "../hooks/useApiData";
import {
  formatCurrency,
  formatDate,
  deleteService,
  getClients,
  getApiErrorMessage,
  getServices,
  getServiceStatusLabel,
  getVehicles,
  updateServiceStatus,
  type Client,
  type Service,
  type Vehicle,
} from "../services/api";
import { downloadServicePdf } from "../utils/servicePdf";

function ApiState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string | null;
  retry: () => void;
}) {
  if (loading) return <p role="status">Carregando dados da API…</p>;
  if (error)
    return (
      <div role="alert" className="api-error">
        <span>Não foi possível carregar os dados: {error}</span>
        <Button variant="secondary" onClick={retry}>
          Tentar novamente
        </Button>
      </div>
    );
  return null;
}

function serviceTotal(service: Service): number {
  return (
    Number(service.valorMaoDeObra || 0) +
    (service.itensServico ?? []).reduce((total, item) => total + Number(item.valorTotal || 0), 0)
  );
}

export function ClientsPage({
  navigate,
  onEdit,
}: {
  navigate: (page: Page) => void;
  onEdit: (client: Client) => void;
}) {
  const { data: clients, loading, error, reload } = useApiData("clients", getClients);
  const [search, setSearch] = useState("");
  const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
  const normalizedDocumentSearch = onlyDigits(search);
  const filteredClients = (clients ?? []).filter((client) => {
    const matchesText = [client.nome, client.celular, client.cpfCnpj, client.email].some((value) =>
      value?.toLocaleLowerCase("pt-BR").includes(normalizedSearch),
    );
    const matchesDocument =
      normalizedDocumentSearch.length > 0 &&
      onlyDigits(client.cpfCnpj ?? "").includes(normalizedDocumentSearch);

    return matchesText || matchesDocument;
  });

  return (
    <>
      <PageTitle
        title="Clientes"
        subtitle="Os dados e o histórico de cada cliente, sempre à mão."
        action={<Button onClick={() => navigate("new-client")}>＋ Novo cliente</Button>}
      />
      <Card className="list-card">
        <div className="list-toolbar">
          <label className="search">
            <img src="/assets/61004.svg" alt="" />
            <input
              aria-label="Buscar clientes"
              placeholder="Buscar por nome, celular, CPF/CNPJ ou e-mail"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <span>{clients?.length ?? 0} clientes cadastrados</span>
        </div>
        <ApiState loading={loading} error={error} retry={reload} />
        {!loading && !error && (
          <>
            <div className="table client-table">
              <div className="table-head">
                <span>NOME DO CLIENTE</span>
                <span>CELULAR</span>
                <span>CPF/CNPJ</span>
                <span>CIDADE</span>
                <span />
              </div>
              {filteredClients.map((client) => (
                <div className="table-row" key={client.id}>
                  <span>{client.nome}</span>
                  <span>{client.celular}</span>
                  <span>{formatCpfCnpj(client.cpfCnpj) || "—"}</span>
                  <span>{client.cidade || "—"}</span>
                  <button type="button" onClick={() => onEdit(client)}>
                    Editar&nbsp; →
                  </button>
                </div>
              ))}
            </div>
            <div className="list-footer">
              <span>
                {filteredClients.length} de {clients?.length ?? 0} clientes
              </span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}

export function ServicesPage({
  navigate,
  onEdit,
  mode,
}: {
  navigate: (page: Page) => void;
  onEdit: (service: Service) => void;
  mode: "orders" | "budgets";
}) {
  const { data: services, loading, error, reload } = useApiData("services", getServices);
  const [search, setSearch] = useState("");
  const [convertingId, setConvertingId] = useState<number | null>(null);
  const [conversionError, setConversionError] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<Service | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Service | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<number | null>(null);
  const isBudgetList = mode === "budgets";
  const records = (services ?? []).filter((service) =>
    isBudgetList ? service.tipoServico === "ORCAMENTO" : service.tipoServico !== "ORCAMENTO",
  );
  const filteredServices = records.filter((service) =>
    [
      service.cliente?.nome,
      service.veiculo?.placa,
      service.tipoServico,
      service.status?.descricao,
      service.status?.codigo,
      service.observacao,
      ...(service.itensServico ?? []).map((item) => item.descricao),
    ].some((value) =>
      value?.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")),
    ),
  );

  function getDescription(service: Service): string {
    const itemDescription = service.itensServico?.find((item) => item.descricao.trim())?.descricao;
    if (service.tipoServico === "ORDEM" || service.tipoServico === "ORCAMENTO") {
      return itemDescription || "—";
    }
    return service.tipoServico || itemDescription || "—";
  }

  function openBudgetApproval(service: Service) {
    setPendingApproval(service);
    setConversionError(null);
  }

  async function downloadDocument(service: Service) {
    setDownloadingPdfId(service.idServico);
    setPdfError(null);
    try {
      await downloadServicePdf(service, isBudgetList ? "ORCAMENTO" : "ORDEM");
    } catch (cause) {
      setPdfError(cause instanceof Error ? cause.message : "Não foi possível gerar o PDF.");
    } finally {
      setDownloadingPdfId(null);
    }
  }

  async function approveBudget() {
    if (!pendingApproval) return;
    const service = pendingApproval;
    const idServico = service.idServico;

    setConvertingId(idServico);
    setConversionError(null);
    try {
      await updateServiceStatus(idServico, "EM_ANDAMENTO");
      setPendingApproval(null);
      reload();
    } catch (cause) {
      setConversionError(`Não foi possível aprovar o orçamento: ${getApiErrorMessage(cause)}`);
    } finally {
      setConvertingId(null);
    }
  }

  async function confirmDeleteService() {
    if (!pendingDelete) return;

    setDeletingId(pendingDelete.idServico);
    setDeleteError(null);
    try {
      await deleteService(pendingDelete.idServico);
      setPendingDelete(null);
      reload();
    } catch (cause) {
      const label = pendingDelete.tipoServico === "ORCAMENTO" ? "orçamento" : "ordem de serviço";
      setDeleteError(`Não foi possível excluir ${label}: ${getApiErrorMessage(cause)}`);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <PageTitle
        title={isBudgetList ? "Orçamentos" : "Ordens de serviço"}
        subtitle={
          isBudgetList
            ? "Consulte e acompanhe o status dos orçamentos."
            : "Acompanhe cada ordem de serviço da entrada à entrega."
        }
        action={
          <Button onClick={() => navigate(isBudgetList ? "new-budget" : "new-service")}>
            ＋ {isBudgetList ? "Novo orçamento" : "Nova ordem"}
          </Button>
        }
      />
      <Card className="list-card">
        <div className="list-toolbar">
          <label className="search">
            <img src="/assets/61004.svg" alt="" />
            <input
              aria-label={`Buscar ${isBudgetList ? "orçamentos" : "ordens de serviço"}`}
              placeholder={`Buscar ${isBudgetList ? "orçamentos" : "ordens"} por cliente, placa, item ou observação`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <span>
            {records.length} {isBudgetList ? "orçamentos" : "ordens"}
          </span>
        </div>
        <ApiState loading={loading} error={error} retry={reload} />
        {pdfError && (
          <p className="form-error" role="alert">
            {pdfError}
          </p>
        )}
        {!loading && !error && (
          <>
            <div className="table service-table">
              <div className="table-head">
                <span>CLIENTE / VEÍCULO</span>
                <span>SERVIÇO</span>
                <span>STATUS</span>
                <span>VALOR</span>
                <span>DATA</span>
                <span />
              </div>
              {filteredServices.map((service) => (
                <div
                  className="table-row service-row-clickable"
                  key={service.idServico}
                  role="button"
                  tabIndex={0}
                  aria-label={`Abrir ${isBudgetList ? "orçamento" : "ordem de serviço"} #${service.idServico}`}
                  onClick={() => onEdit(service)}
                  onKeyDown={(event) => {
                    if (
                      event.target === event.currentTarget &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      onEdit(service);
                    }
                  }}
                >
                  <span>
                    <b>{service.cliente?.nome ?? "Cliente não informado"}</b>
                    <small>
                      {service.veiculo?.marca} {service.veiculo?.modelo} ·{" "}
                      {service.veiculo?.placa || "Sem placa"}
                    </small>
                  </span>
                  <span>{getDescription(service)}</span>
                  <span>
                    <Status>{getServiceStatusLabel(service)}</Status>
                  </span>
                  <strong>{formatCurrency(serviceTotal(service))}</strong>
                  <span>{formatDate(service.dataOrdem ?? service.dataOrcamento)}</span>
                  <span className="service-actions">
                    {isBudgetList && service.status?.codigo === "ABERTO" && (
                      <button
                        type="button"
                        disabled={convertingId === service.idServico}
                        onClick={(event) => {
                          event.stopPropagation();
                          openBudgetApproval(service);
                        }}
                      >
                        {convertingId === service.idServico ? "Aprovando…" : "Aprovar orçamento"}
                      </button>
                    )}
                    {(service.tipoServico === "ORDEM" || service.status?.codigo === "ABERTO") && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setPendingDelete(service);
                          setDeleteError(null);
                        }}
                      >
                        Excluir {service.tipoServico === "ORCAMENTO" ? "orçamento" : "ordem"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={downloadingPdfId === service.idServico}
                      onClick={(event) => {
                        event.stopPropagation();
                        void downloadDocument(service);
                      }}
                    >
                      {downloadingPdfId === service.idServico
                        ? "Gerando PDF…"
                        : `Baixar ${isBudgetList ? "orçamento" : "ordem"}`}
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onEdit(service);
                      }}
                    >
                      Editar&nbsp; →
                    </button>
                  </span>
                </div>
              ))}
            </div>
            <div className="list-footer">
              <span>
                {filteredServices.length} de {records.length}{" "}
                {isBudgetList ? "orçamentos" : "ordens"}
              </span>
            </div>
          </>
        )}
      </Card>
      {pendingApproval && (
        <BudgetApprovalModal
          budgetId={pendingApproval.idServico}
          busy={convertingId === pendingApproval.idServico}
          error={conversionError}
          onApprove={approveBudget}
          onClose={() => {
            if (convertingId === null) {
              setPendingApproval(null);
              setConversionError(null);
            }
          }}
        />
      )}
      {pendingDelete && (
        <div
          className="modal-backdrop"
          onMouseDown={() => {
            if (deletingId === null) setPendingDelete(null);
          }}
        >
          <section
            className="modal labor-cost-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-service-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fechar confirmação"
              disabled={deletingId !== null}
              onClick={() => setPendingDelete(null)}
            >
              ×
            </button>
            <h2 id="delete-service-title">
              Excluir {pendingDelete.tipoServico === "ORCAMENTO" ? "orçamento" : "ordem de serviço"}?
            </h2>
            <p>
              Confirma a exclusão de{" "}
              {pendingDelete.tipoServico === "ORCAMENTO" ? "orçamento" : "ordem de serviço"}{" "}
              <strong>#{pendingDelete.idServico}</strong>? Esta ação não pode ser desfeita.
              {pendingDelete.tipoServico === "ORDEM" &&
                " Os itens, o agendamento e as movimentações de caixa associados também serão excluídos."}
            </p>
            {deleteError && (
              <p className="form-error" role="alert">
                {deleteError}
              </p>
            )}
            <div className="form-actions">
              <Button
                type="button"
                variant="secondary"
                disabled={deletingId !== null}
                onClick={() => setPendingDelete(null)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={deletingId !== null}
                onClick={confirmDeleteService}
              >
                {deletingId !== null ? "Excluindo…" : "Excluir"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export function VehiclesPage({
  navigate,
  onEdit,
}: {
  navigate: (page: Page) => void;
  onEdit: (vehicle: Vehicle & { cliente: Client }) => void;
}) {
  const { data: vehicles, loading, error, reload } = useApiData("vehicles", getVehicles);
  const [search, setSearch] = useState("");
  const filteredVehicles = (vehicles ?? []).filter((vehicle) =>
    [vehicle.placa, vehicle.modelo, vehicle.marca, vehicle.cliente.nome, vehicle.cliente.celular]
      .join(" ")
      .toLocaleLowerCase("pt-BR")
      .includes(search.toLocaleLowerCase("pt-BR")),
  );

  return (
    <>
      <PageTitle
        title="Veículos"
        subtitle="Encontre cada veículo e seu proprietário em poucos segundos."
        action={<Button onClick={() => navigate("new-vehicle")}>＋ Adicionar veículo</Button>}
      />
      <Card className="list-card">
        <div className="list-toolbar">
          <label className="search wide">
            <img src="/assets/61004.svg" alt="" />
            <input
              aria-label="Buscar veículos"
              placeholder="Buscar por placa, nome do veículo ou proprietário"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <span>{vehicles?.length ?? 0} veículos cadastrados</span>
        </div>
        <ApiState loading={loading} error={error} retry={reload} />
        {!loading && !error && (
          <>
            <div className="table vehicle-table">
              <div className="table-head">
                <span>PLACA</span>
                <span>VEÍCULO</span>
                <span>PROPRIETÁRIO</span>
                <span />
              </div>
              {filteredVehicles.map((vehicle) => (
                <div className="table-row" key={vehicle.idVeiculo}>
                  <span className="plate">{vehicle.placa || "Sem placa"}</span>
                  <span>
                    <b>
                      {vehicle.marca} {vehicle.modelo}
                    </b>
                    <small>
                      {[vehicle.cor, vehicle.anoModelo].filter(Boolean).join(" · ") || "—"}
                    </small>
                  </span>
                  <span>
                    <b>{vehicle.cliente.nome}</b>
                    <small>{vehicle.cliente.celular}</small>
                  </span>
                  <button type="button" onClick={() => onEdit(vehicle)}>
                    Editar&nbsp; →
                  </button>
                </div>
              ))}
            </div>
            <div className="list-footer">
              <span>
                {filteredVehicles.length} de {vehicles?.length ?? 0} veículos
              </span>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
