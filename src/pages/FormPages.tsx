import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ModalContent, Page } from "../types/navigation";
import { Button, Card, Field, PageTitle } from "../components/ui";
import BudgetApprovalModal from "../components/BudgetApprovalModal";
import OrderCompletionModal from "../components/OrderCompletionModal";
import { useApiData } from "../hooks/useApiData";
import { downloadServicePdf } from "../utils/servicePdf";
import { formatCep, formatCpfCnpj, formatPhone, onlyDigits } from "../utils/clientFields";
import {
  createClient,
  createLaborCost,
  createService,
  createVehicle,
  formatCurrency,
  getApiErrorMessage,
  getClients,
  getLaborCosts,
  getVehiclesForClient,
  lookupVehicleByPlate,
  startGlobalLoading,
  toLocalDateTime,
  type Client,
  type ClientRequest,
  type LaborCost,
  type LaborCostRequest,
  type ServicePaymentRequest,
  type ServicePaymentResult,
  type ServiceStatusCode,
  type Service,
  type ServiceKind,
  type ServiceItem,
  type ServiceRequest,
  type Vehicle,
  type VehicleRequest,
  updateClient,
  updateService,
  updateServiceStatus,
  updateVehicle,
} from "../services/api";

export function NewClientPage({
  navigate,
  initialClient,
}: {
  navigate: (page: Page) => void;
  initialClient?: Client | null;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cpfCnpj, setCpfCnpj] = useState(() => onlyDigits(initialClient?.cpfCnpj ?? ""));
  const [cep, setCep] = useState(() => onlyDigits(initialClient?.cep ?? ""));
  const [phone, setPhone] = useState(() => onlyDigits(initialClient?.celular ?? "").slice(0, 11));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const form = new FormData(event.currentTarget);

    try {
      const request: ClientRequest = {
        nome: String(form.get("nome")),
        celular: phone,
        cpfCnpj,
        email: String(form.get("email") || "").trim(),
        cep,
        cidade: String(form.get("cidade") || ""),
        rua: String(form.get("rua") || ""),
        numero: String(form.get("numero") || ""),
        bairro: String(form.get("bairro") || ""),
      };
      if (initialClient) {
        await updateClient(initialClient.id, request);
      } else {
        await createClient(request);
      }
      navigate("clients");
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageTitle
        back={
          <button className="back" onClick={() => navigate("clients")}>
            ← Voltar para clientes
          </button>
        }
        title={initialClient ? "Editar cliente" : "Novo cliente"}
        subtitle={
          initialClient
            ? "Atualize os dados cadastrais do cliente."
            : "Comece pelo essencial. Os dados complementares podem ficar para depois."
        }
      />
      <div className="form-aside-layout">
        <Card className="form-card">
          <form onSubmit={submit}>
            <h2>Dados do cliente</h2>
            <p className="muted">Somente nome e celular são obrigatórios.</p>
            <Field
              label="Nome completo *"
              name="nome"
              placeholder="Ex.: Carlos Eduardo"
              defaultValue={initialClient?.nome ?? ""}
              required
            />
            <div className="form-grid two">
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
            </div>
            <div className="form-grid two">
              <Field
                label="E-mail · opcional"
                name="email"
                type="email"
                placeholder="cliente@exemplo.com"
                defaultValue={initialClient?.email ?? ""}
                maxLength={100}
              />
            </div>
            <hr />
            <h2>Endereço</h2>
            <p className="muted">Campos opcionais do cadastro.</p>
            <div className="form-grid two">
              <Field
                label="CEP · opcional"
                name="cep"
                placeholder="00000-000"
                value={formatCep(cep)}
                maxLength={9}
                inputMode="numeric"
                onChange={(event) => setCep(onlyDigits(event.target.value).slice(0, 8))}
              />
              <Field
                label="Rua / avenida"
                name="rua"
                placeholder="Nome do logradouro"
                defaultValue={initialClient?.rua ?? ""}
              />
              <Field
                label="Número"
                name="numero"
                placeholder="Nº"
                defaultValue={initialClient?.numero ?? ""}
              />
            </div>
            <div className="form-grid two">
              <Field
                label="Bairro"
                name="bairro"
                placeholder="Nome do bairro"
                defaultValue={initialClient?.bairro ?? ""}
              />
              <Field
                label="Cidade"
                name="cidade"
                placeholder="Nome da cidade"
                defaultValue={initialClient?.cidade ?? ""}
              />
            </div>
            {error && (
              <p className="form-error" role="alert">
                Não foi possível salvar o cliente: {error}
              </p>
            )}
            <div className="form-actions">
              <Button variant="secondary" type="button" onClick={() => navigate("clients")}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Salvando…" : initialClient ? "Salvar alterações" : "Salvar cliente"}
              </Button>
            </div>
          </form>
        </Card>
        <Card className="guide-card">
          <h2>{initialClient ? "Cadastro do cliente" : "Atenda agora. Complete depois."}</h2>
          <p>
            {initialClient
              ? "Atualize os dados cadastrais sem criar um novo registro."
              : "Informe nome e celular; CPF/CNPJ, e-mail e endereço são opcionais."}
          </p>
          <hr />
          <h3>{initialClient ? "Histórico existente" : "Cliente sempre vinculado"}</h3>
          <p>
            {initialClient
              ? "Veículos e serviços permanecem associados ao mesmo cliente."
              : "O cadastro criado pode ser selecionado nos formulários de veículo e ordem de serviço."}
          </p>
        </Card>
      </div>
    </>
  );
}

interface ServiceItemDraft {
  descricao: string;
  quantidade: string;
  valorUnidade: string;
}

const emptyItem: ServiceItemDraft = { descricao: "", quantidade: "1", valorUnidade: "" };

interface LaborCostRowDraft {
  id: number;
  cost: LaborCost | null;
}

function normalizeLaborSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
}

function LaborCostPicker({
  costs,
  autoFocus,
  onSelect,
}: {
  costs: LaborCost[];
  autoFocus: boolean;
  onSelect: (cost: LaborCost) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const filteredCosts = costs.filter((cost) =>
    normalizeLaborSearch(`${cost.servico} ${cost.observacao ?? ""}`).includes(
      normalizeLaborSearch(query),
    ),
  );

  function choose(cost: LaborCost) {
    onSelect(cost);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="labor-cost-picker">
      <input
        role="combobox"
        aria-label="Buscar mão de obra"
        aria-autocomplete="list"
        aria-expanded={open}
        placeholder="Digite para buscar mão de obra"
        value={query}
        autoComplete="off"
        autoFocus={autoFocus}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "Enter" && open && filteredCosts[0]) {
            event.preventDefault();
            choose(filteredCosts[0]);
          }
        }}
      />
      {open && (
        <div className="labor-cost-options" role="listbox">
          {filteredCosts.length ? (
            filteredCosts.map((cost) => (
              <button
                type="button"
                role="option"
                aria-selected="false"
                key={cost.id}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(cost)}
              >
                <b>{cost.servico}</b>
                <small>
                  {cost.observacao || "Sem observação"} · {formatCurrency(Number(cost.valor))}
                </small>
              </button>
            ))
          ) : (
            <p>Nenhuma mão de obra encontrada.</p>
          )}
        </div>
      )}
    </div>
  );
}

function dateTimeInputValue(value?: string | null): string {
  const parsed = value ? new Date(value) : new Date();
  const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function NewServicePage({
  kind,
  navigate,
  openModal,
  preferredClient,
  initialService,
}: {
  kind: ServiceKind;
  navigate: (page: Page) => void;
  openModal: (content: ModalContent) => void;
  preferredClient: Client | null;
  initialService?: Service | null;
}) {
  const isBudget = kind === "ORCAMENTO";
  const isEditing = Boolean(initialService);
  const isFinalizedOrder =
    isEditing &&
    !isBudget &&
    ["PAGO", "FINALIZADO", "PAGO_NAO_ENTREGUE"].includes(initialService?.status?.codigo ?? "");
  const recordArticle = isBudget ? "o orçamento" : "a ordem de serviço";
  const recordConnection = isBudget ? "ao orçamento" : "à ordem de serviço";
  const recordTotalLabel = isBudget ? "do orçamento" : "da ordem de serviço";
  const recordSubject = isFinalizedOrder
    ? "A ordem de serviço foi finalizada"
    : isBudget
      ? `O orçamento será ${isEditing ? "atualizado" : "criado"}`
      : `A ordem de serviço será ${isEditing ? "atualizada" : "criada"}`;
  const defaultClient = initialService?.cliente ?? preferredClient;
  const listPage: Page = isBudget ? "budgets" : "services";
  const {
    data: clients,
    loading: clientsLoading,
    error: clientsError,
    reload: reloadClients,
  } = useApiData(`service-clients-${defaultClient?.id ?? "default"}`, getClients);
  const {
    data: availableLaborCosts,
    loading: laborCostsLoading,
    error: laborCostsError,
    reload: reloadLaborCosts,
  } = useApiData("service-labor-costs", getLaborCosts);
  const [clientId, setClientId] = useState(() => String(initialService?.cliente.id ?? ""));
  const [clientTouched, setClientTouched] = useState(false);
  const preferredClientIsAvailable = clients?.some((client) => client.id === defaultClient?.id);
  const resolvedClientId = clientTouched
    ? clientId
    : preferredClientIsAvailable
      ? String(defaultClient?.id)
      : clientId || String(clients?.[0]?.id ?? "");
  const selectedClient = clients?.find((client) => String(client.id) === resolvedClientId);
  const {
    data: vehicles,
    loading: vehiclesLoading,
    error: vehiclesError,
    reload: reloadVehicles,
  } = useApiData(`service-vehicles-${resolvedClientId}`, () =>
    resolvedClientId
      ? getVehiclesForClient(Number(resolvedClientId))
      : Promise.resolve([] as Vehicle[]),
  );
  const [vehicleId, setVehicleId] = useState(() => String(initialService?.veiculo.idVeiculo ?? ""));
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [vehicleDraft, setVehicleDraft] = useState<VehicleRequest>({
    placa: "",
    marca: "",
    modelo: "",
    anoFabricacao: "",
    anoModelo: "",
    cor: "",
    combustivel: "",
  });
  const [savingVehicle, setSavingVehicle] = useState(false);
  const [lookingUpPlate, setLookingUpPlate] = useState(false);
  const [vehicleError, setVehicleError] = useState<string | null>(null);
  const [vehicleLookupMessage, setVehicleLookupMessage] = useState<string | null>(null);
  const selectedVehicle =
    vehicles?.find((vehicle) => String(vehicle.idVeiculo) === vehicleId) ?? vehicles?.[0];
  const [laborRows, setLaborRows] = useState<LaborCostRowDraft[]>(() =>
    (initialService?.custosMaoDeObra ?? []).map((cost, id) => ({ id, cost })),
  );
  const nextLaborRowId = useRef(initialService?.custosMaoDeObra?.length ?? 0);
  const [laborCostFormOpen, setLaborCostFormOpen] = useState(false);
  const [savingLaborCost, setSavingLaborCost] = useState(false);
  const [laborCostFormError, setLaborCostFormError] = useState<string | null>(null);
  const savedLaborAmount = (initialService?.custosMaoDeObra ?? []).reduce(
    (total, cost) => total + Number(cost.valor || 0),
    0,
  );
  const legacyLaborAmount = initialService
    ? Number(initialService.valorMaoDeObra || 0) - savedLaborAmount
    : 0;
  const [orderDate, setOrderDate] = useState(() =>
    dateTimeInputValue(initialService?.dataOrdem ?? initialService?.dataOrcamento),
  );
  const [observation, setObservation] = useState(initialService?.observacao ?? "");
  const [items, setItems] = useState<ServiceItemDraft[]>(() =>
    initialService?.itensServico?.length
      ? initialService.itensServico.map((item) => ({
          descricao: item.descricao,
          quantidade: String(item.quantidade),
          valorUnidade: String(item.valorUnidade),
        }))
      : [{ ...emptyItem }],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [completionOpen, setCompletionOpen] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [currentStatus, setCurrentStatus] = useState(initialService?.status?.codigo ?? "");
  useEffect(() => {
    setCurrentStatus(initialService?.status?.codigo ?? "");
  }, [initialService?.idServico, initialService?.status?.codigo]);
  const itemsTotal = items.reduce(
    (total, item) =>
      item.descricao.trim()
        ? total + Number(item.quantidade || 0) * Number(item.valorUnidade || 0)
        : total,
    0,
  );
  const laborAmount =
    legacyLaborAmount + laborRows.reduce((total, row) => total + Number(row.cost?.valor || 0), 0);
  const orderTotal = laborAmount + itemsTotal;
  const selectedLaborCostIds = laborRows.flatMap((row) => (row.cost ? [row.cost.id] : []));

  function updateItem(index: number, patch: Partial<ServiceItemDraft>) {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    );
  }

  function addLaborRow() {
    const id = nextLaborRowId.current;
    nextLaborRowId.current += 1;
    setLaborRows((current) => [...current, { id, cost: null }]);
    setError(null);
  }

  async function submitLaborCost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const request: LaborCostRequest = {
      servico: String(form.get("servico") || "").trim(),
      observacao: String(form.get("observacao") || "").trim(),
      valor: Number(form.get("valor")),
    };

    setSavingLaborCost(true);
    setLaborCostFormError(null);
    try {
      const cost = await createLaborCost(request);
      const emptyRow = laborRows.find((row) => !row.cost);
      if (emptyRow) {
        setLaborRows((current) =>
          current.map((row) => (row.id === emptyRow.id ? { ...row, cost } : row)),
        );
      } else {
        const id = nextLaborRowId.current;
        nextLaborRowId.current += 1;
        setLaborRows((current) => [...current, { id, cost }]);
      }
      setError(null);
      reloadLaborCosts();
      setLaborCostFormOpen(false);
    } catch (cause) {
      setLaborCostFormError(getApiErrorMessage(cause));
    } finally {
      setSavingLaborCost(false);
    }
  }

  function selectLaborCost(rowId: number, cost: LaborCost) {
    setLaborRows((current) => current.map((row) => (row.id === rowId ? { ...row, cost } : row)));
    setError(null);
  }

  function removeLaborRow(rowId: number) {
    setLaborRows((current) => current.filter((row) => row.id !== rowId));
    setError(null);
  }

  function updateVehicleDraft(field: keyof VehicleRequest, value: string) {
    setVehicleDraft((current) => ({ ...current, [field]: value }));
  }

  async function lookupOrderVehicleByPlate() {
    const plate = vehicleDraft.placa?.trim();
    if (!plate) {
      setVehicleError("Informe a placa para consultar os dados do veículo.");
      return;
    }

    setLookingUpPlate(true);
    setVehicleError(null);
    setVehicleLookupMessage(null);
    try {
      const vehicleDetails = await lookupVehicleByPlate(plate);
      setVehicleDraft((current) => ({
        ...current,
        ...vehicleDetails,
        placa: vehicleDetails.placa || current.placa,
      }));
      setVehicleLookupMessage("Dados consultados. Confira os campos antes de salvar.");
    } catch (cause) {
      setVehicleError(`Não foi possível consultar a placa: ${getApiErrorMessage(cause)}`);
    } finally {
      setLookingUpPlate(false);
    }
  }

  async function saveVehicleForOrder() {
    if (!selectedClient) {
      setVehicleError("Selecione um cliente antes de cadastrar o veículo.");
      return;
    }

    const plate = vehicleDraft.placa?.trim();
    if (
      (!isBudget && !plate) ||
      !vehicleDraft.marca.trim() ||
      !vehicleDraft.modelo.trim() ||
      !vehicleDraft.combustivel?.trim()
    ) {
      setVehicleError(
        isBudget
          ? "Preencha a marca, modelo e combustível."
          : "Preencha a placa, marca, modelo e combustível.",
      );
      return;
    }

    setSavingVehicle(true);
    setVehicleError(null);
    setVehicleLookupMessage(null);
    try {
      const createdVehicle = await createVehicle(selectedClient.id, {
        ...vehicleDraft,
        placa: plate || undefined,
      });
      setVehicleId(String(createdVehicle.idVeiculo));
      setVehicleDraft({
        placa: "",
        marca: "",
        modelo: "",
        anoFabricacao: "",
        anoModelo: "",
        cor: "",
        combustivel: "",
      });
      setShowVehicleForm(false);
      reloadVehicles();
    } catch (cause) {
      setVehicleError(getApiErrorMessage(cause));
    } finally {
      setSavingVehicle(false);
    }
  }

  function buildServiceRequest(serviceKind: ServiceKind): ServiceRequest | null {
    if (laborRows.some((row) => !row.cost)) {
      setError("Selecione uma mão de obra em cada linha adicionada.");
      return null;
    }
    if (!laborRows.length && legacyLaborAmount <= 0) {
      setError("Adicione ao menos uma mão de obra.");
      return null;
    }
    if (!items.some((item) => item.descricao.trim())) {
      setError("Informe ao menos um item com descrição para identificar o pedido.");
      return null;
    }
    if (!selectedClient || !selectedVehicle) {
      setError("Selecione um cliente que tenha ao menos um veículo cadastrado.");
      return null;
    }

    const requestItems: ServiceItem[] = items
      .filter((item) => item.descricao.trim())
      .map((item) => {
        const quantidade = Number(item.quantidade);
        const valorUnidade = Number(item.valorUnidade);
        return {
          descricao: item.descricao.trim(),
          quantidade,
          valorUnidade,
          valorTotal: quantidade * valorUnidade,
        };
      });
    const selectedDate = toLocalDateTime(new Date(orderDate));
    const request: ServiceRequest = {
      cliente: selectedClient,
      veiculo: selectedVehicle,
      status: initialService?.status ?? {
        codigo: "ABERTO",
        descricao: "Serviço aberto / aguardando início",
      },
      tipoServico: serviceKind,
      valorMaoDeObra: laborAmount,
      custosMaoDeObraIds: selectedLaborCostIds,
      ...(serviceKind === "ORCAMENTO"
        ? { dataOrcamento: selectedDate }
        : initialService?.dataOrcamento
          ? { dataOrcamento: initialService.dataOrcamento }
          : {}),
      ...(serviceKind === "ORDEM"
        ? { dataOrdem: selectedDate }
        : initialService?.dataOrdem
          ? { dataOrdem: initialService.dataOrdem }
          : {}),
      observacao: observation,
      itensServico: requestItems,
    };

    return request;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isFinalizedOrder) return;
    const request = buildServiceRequest(kind);
    if (!request) return;

    setSaving(true);
    setError(null);
    try {
      if (initialService) {
        await updateService(initialService.idServico, request);
      } else {
        await createService(request);
      }
      navigate(listPage);
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  function openBudgetApproval() {
    if (!initialService || !isBudget || initialService.status?.codigo !== "ABERTO") {
      return;
    }

    setError(null);
    setApprovalOpen(true);
  }

  async function approveBudget() {
    if (!initialService || !approvalOpen) return;

    setSaving(true);
    setError(null);
    try {
      await updateServiceStatus(initialService.idServico, "EM_ANDAMENTO");
      setApprovalOpen(false);
      navigate("budgets");
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  async function changeOrderStatus(
    statusCode: ServiceStatusCode,
    payment?: ServicePaymentRequest,
  ): Promise<ServicePaymentResult | void> {
    if (!initialService || isBudget) return;

    setSaving(true);
    setStatusError(null);
    try {
      const result = await updateServiceStatus(initialService.idServico, statusCode, payment);
      if (result && result.statusCodigo === "AGUARDANDO_PAGAMENTO") {
        setCurrentStatus(result.statusCodigo);
        return result;
      }
      if (statusCode === "EM_ANDAMENTO") {
        setCurrentStatus(statusCode);
        return result;
      }
      setCompletionOpen(false);
      navigate("services");
      return result;
    } catch (cause) {
      setStatusError(getApiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  async function downloadDocument() {
    if (!initialService) return;
    setGeneratingPdf(true);
    setPdfError(null);
    const finishLoading = startGlobalLoading();
    try {
      await downloadServicePdf(initialService, isBudget ? "ORCAMENTO" : "ORDEM");
    } catch (cause) {
      setPdfError(cause instanceof Error ? cause.message : "Não foi possível gerar o PDF.");
    } finally {
      finishLoading();
      setGeneratingPdf(false);
    }
  }

  const orderStatus = currentStatus;
  const canStartOrder = isEditing && !isBudget && orderStatus === "ABERTO";
  const canResumeOrder = isEditing && !isBudget && orderStatus === "AGUARD_PECAS";
  const canMoveToWaitingParts = isEditing && !isBudget && orderStatus === "EM_ANDAMENTO";
  const canFinalizeOrder =
    isEditing &&
    !isBudget &&
    ["EM_ANDAMENTO", "AGUARD_PECAS", "AGUARDANDO_PAGAMENTO", "FINALIZADO_N_PAGO"].includes(
      orderStatus ?? "",
    );

  return (
    <>
      <PageTitle
        back={
          <button className="back" onClick={() => navigate(listPage)}>
            ← Voltar para {isBudget ? "orçamentos" : "serviços"}
          </button>
        }
        title={
          isEditing
            ? isFinalizedOrder
              ? "Visualizar ordem de serviço"
              : `Editar ${isBudget ? "orçamento" : "ordem de serviço"}`
            : isBudget
              ? "Novo orçamento"
              : "Nova ordem de serviço"
        }
        subtitle={
          isFinalizedOrder
            ? "Esta ordem foi finalizada e está disponível somente para consulta."
            : isEditing
              ? "Atualize os dados e os itens deste registro."
              : isBudget
                ? "Registre a estimativa de serviços, peças e mão de obra para o cliente."
                : "Crie uma ordem diretamente ou a partir de um orçamento aprovado."
        }
      />
      {clientsError && (
        <div className="api-error" role="alert">
          <span>Não foi possível carregar os clientes: {clientsError}</span>
          <Button variant="secondary" onClick={reloadClients}>
            Tentar novamente
          </Button>
        </div>
      )}
      <form className="service-form" onSubmit={submit}>
        <fieldset className="service-form-fields" disabled={isFinalizedOrder}>
          <Card className="order-client">
            <div className="card-title">
              <h2>Cliente *</h2>
              <button
                type="button"
                onClick={() => openModal({ title: "Novo cliente", body: "", quickClient: true })}
              >
                ＋ Novo cliente
              </button>
            </div>
            <label className="field">
              <span>Selecione o cliente</span>
              <select
                value={resolvedClientId}
                onChange={(event) => {
                  setClientTouched(true);
                  setClientId(event.target.value);
                  setVehicleId("");
                  setShowVehicleForm(false);
                  setVehicleError(null);
                }}
                required
                disabled={clientsLoading || !clients?.length}
              >
                <option value="" disabled>
                  {clientsLoading ? "Carregando clientes…" : "Selecione um cliente"}
                </option>
                {(clients ?? []).map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.nome} · {client.celular}
                  </option>
                ))}
              </select>
            </label>
            {selectedClient && (
              <div className="selected-client">
                <span>
                  <b>{selectedClient.nome}</b>
                  <small>{selectedClient.celular}</small>
                </span>
                <span className="selected">Selecionado</span>
              </div>
            )}
            <p className="muted">Este cliente será vinculado {recordConnection}.</p>
          </Card>
          <Card>
            <div className="form-grid two">
              <label className="field">
                <span>Veículo *</span>
                <select
                  value={selectedVehicle?.idVeiculo ?? ""}
                  onChange={(event) => setVehicleId(event.target.value)}
                  required
                  disabled={vehiclesLoading || !vehicles?.length}
                >
                  <option value="" disabled>
                    {vehiclesLoading ? "Carregando veículos…" : "Selecione um veículo"}
                  </option>
                  {(vehicles ?? []).map((vehicle) => (
                    <option key={vehicle.idVeiculo} value={vehicle.idVeiculo}>
                      {vehicle.marca} {vehicle.modelo} · {vehicle.placa || "Sem placa"}
                    </option>
                  ))}
                </select>
              </label>
              <Field
                label={`${isBudget ? "Data do orçamento" : "Data da ordem"} *`}
                type="datetime-local"
                value={orderDate}
                onChange={(event) => setOrderDate(event.target.value)}
                required
              />
            </div>
            {vehiclesError && (
              <div className="api-error" role="alert">
                <span>Não foi possível carregar os veículos: {vehiclesError}</span>
                <Button variant="secondary" type="button" onClick={reloadVehicles}>
                  Tentar novamente
                </Button>
              </div>
            )}
            {!vehiclesLoading && !vehiclesError && selectedClient && !vehicles?.length && (
              <div className="vehicle-empty" role="status">
                <span>
                  Este cliente ainda não possui veículo cadastrado para{" "}
                  {isBudget ? "o orçamento" : "a ordem de serviço"}.
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setVehicleError(null);
                    setShowVehicleForm(true);
                  }}
                >
                  ＋ Cadastrar veículo
                </Button>
              </div>
            )}
            {showVehicleForm && selectedClient && (
              <Card className="inline-vehicle-form">
                <div>
                  <h3>Cadastrar veículo para {selectedClient.nome}</h3>
                  <p className="muted">
                    O veículo será vinculado a este cliente e selecionado para{" "}
                    {isBudget ? "o orçamento" : "a ordem de serviço"}.
                  </p>
                </div>
                <div className="inline-vehicle-plate">
                  <Field
                    label={isBudget ? "Placa · opcional" : "Placa *"}
                    value={vehicleDraft.placa ?? ""}
                    onChange={(event) => {
                      updateVehicleDraft("placa", event.target.value.toUpperCase());
                      setVehicleError(null);
                      setVehicleLookupMessage(null);
                    }}
                    placeholder="ABC-1D23"
                    required={!isBudget}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={lookupOrderVehicleByPlate}
                    disabled={lookingUpPlate || savingVehicle}
                  >
                    {lookingUpPlate ? "Consultando…" : "Buscar dados pela placa"}
                  </Button>
                </div>
                {vehicleLookupMessage && (
                  <p className="success-strip" role="status">
                    {vehicleLookupMessage}
                  </p>
                )}
                <div className="form-grid two">
                  <Field
                    label="Marca *"
                    value={vehicleDraft.marca}
                    onChange={(event) => updateVehicleDraft("marca", event.target.value)}
                    placeholder="Ex.: Fiat"
                  />
                  <Field
                    label="Modelo *"
                    value={vehicleDraft.modelo}
                    onChange={(event) => updateVehicleDraft("modelo", event.target.value)}
                    placeholder="Ex.: Argo"
                  />
                  <Field
                    label="Combustível *"
                    value={vehicleDraft.combustivel ?? ""}
                    onChange={(event) => updateVehicleDraft("combustivel", event.target.value)}
                    placeholder="Ex.: Flex"
                  />
                  <Field
                    label="Ano de fabricação"
                    type="number"
                    value={vehicleDraft.anoFabricacao ?? ""}
                    onChange={(event) => updateVehicleDraft("anoFabricacao", event.target.value)}
                  />
                  <Field
                    label="Ano modelo"
                    type="number"
                    value={vehicleDraft.anoModelo ?? ""}
                    onChange={(event) => updateVehicleDraft("anoModelo", event.target.value)}
                  />
                  <Field
                    label="Cor"
                    value={vehicleDraft.cor ?? ""}
                    onChange={(event) => updateVehicleDraft("cor", event.target.value)}
                  />
                </div>
                {vehicleError && (
                  <p className="form-error" role="alert">
                    {vehicleError}
                  </p>
                )}
                <div className="inline-vehicle-actions">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowVehicleForm(false)}
                    disabled={savingVehicle}
                  >
                    Cancelar
                  </Button>
                  <Button type="button" onClick={saveVehicleForOrder} disabled={savingVehicle}>
                    {savingVehicle ? "Salvando…" : "Salvar veículo"}
                  </Button>
                </div>
              </Card>
            )}
            <label className="field">
              <span>Observação</span>
              <textarea
                rows={3}
                maxLength={255}
                value={observation}
                onChange={(event) => setObservation(event.target.value)}
                placeholder="Informações adicionais sobre o serviço"
              />
            </label>
          </Card>
          <Card className="items-card">
            <div className="card-title">
              <h2>{isBudget ? "Itens do orçamento" : "Itens da ordem"}</h2>
              <span>
                {isBudget
                  ? "Informe os serviços e peças previstos no orçamento."
                  : "Informe os serviços e peças incluídos nesta ordem."}
              </span>
            </div>
            <div className="item-head">
              <span>DESCRIÇÃO DO ITEM</span>
              <span>QTD.</span>
              <span>VALOR UNIT.</span>
              <span />
            </div>
            {items.map((item, index) => (
              <div className="item-row" key={index}>
                <input
                  aria-label="Descrição do item"
                  placeholder="Descrição"
                  value={item.descricao}
                  onChange={(event) => updateItem(index, { descricao: event.target.value })}
                />
                <input
                  aria-label="Quantidade"
                  type="number"
                  min="1"
                  value={item.quantidade}
                  onChange={(event) => updateItem(index, { quantidade: event.target.value })}
                />
                <input
                  aria-label="Valor unitário"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0,00"
                  value={item.valorUnidade}
                  onChange={(event) => updateItem(index, { valorUnidade: event.target.value })}
                />
                <button
                  type="button"
                  aria-label="Remover item"
                  onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                  disabled={items.length === 1}
                >
                  ×
                </button>
              </div>
            ))}
            <div className="items-total items-add-only">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setItems((current) => [...current, { ...emptyItem }])}
              >
                ＋ Adicionar item
              </Button>
            </div>
          </Card>
          <Card className="items-card labor-costs-card">
            <div className="card-title">
              <h2>Mão de obra</h2>
              <span>Adicione uma ou mais mãos de obra cadastradas.</span>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setLaborCostFormError(null);
                  setLaborCostFormOpen(true);
                }}
              >
                ＋ Nova mão de obra
              </Button>
            </div>
            {laborCostsLoading && (
              <p className="api-state" role="status">
                Carregando mãos de obra…
              </p>
            )}
            {laborCostsError && (
              <div className="api-error" role="alert">
                <span>Não foi possível carregar as mãos de obra: {laborCostsError}</span>
                <Button type="button" variant="secondary" onClick={reloadLaborCosts}>
                  Tentar novamente
                </Button>
              </div>
            )}
            {!laborCostsLoading && !laborCostsError && !availableLaborCosts?.length && (
              <div className="info-strip labor-cost-empty">
                <span>Cadastre uma mão de obra para adicioná-la ao pedido.</span>
              </div>
            )}
            <div className="item-head labor-cost-head">
              <span>SERVIÇO</span>
              <span>OBSERVAÇÃO</span>
              <span>VALOR</span>
              <span />
            </div>
            {legacyLaborAmount > 0 && (
              <div className="labor-cost-row legacy-labor-cost">
                <b>Mão de obra anterior</b>
                <span>Valor existente neste registro</span>
                <strong>{formatCurrency(legacyLaborAmount)}</strong>
                <span />
              </div>
            )}
            {laborRows.map((row, index) => (
              <div className="labor-cost-row" key={row.id}>
                {row.cost ? (
                  <>
                    <b title={row.cost.servico}>{row.cost.servico}</b>
                    <span title={row.cost.observacao || undefined}>
                      {row.cost.observacao || "—"}
                    </span>
                    <strong>{formatCurrency(Number(row.cost.valor))}</strong>
                  </>
                ) : (
                  <>
                    <LaborCostPicker
                      costs={availableLaborCosts ?? []}
                      autoFocus={index === laborRows.length - 1}
                      onSelect={(cost) => selectLaborCost(row.id, cost)}
                    />
                    <span className="muted">Selecione um serviço</span>
                    <span>—</span>
                  </>
                )}
                <button
                  type="button"
                  aria-label="Remover mão de obra"
                  onClick={() => removeLaborRow(row.id)}
                >
                  ×
                </button>
              </div>
            ))}
            <div className="items-total items-add-only">
              <Button
                type="button"
                variant="secondary"
                onClick={addLaborRow}
                disabled={
                  laborCostsLoading || Boolean(laborCostsError) || !availableLaborCosts?.length
                }
              >
                ＋ Adicionar mão de obra
              </Button>
            </div>
          </Card>
          <Card className="service-total-card">
            <h2>Resumo do valor</h2>
            <div className="service-total-lines">
              <span>Todos os itens</span>
              <strong>{formatCurrency(itemsTotal)}</strong>
              <span>Todas as mãos de obra</span>
              <strong>{formatCurrency(laborAmount)}</strong>
            </div>
            <div className="service-grand-total">
              <span>Total {recordTotalLabel}</span>
              <strong>{formatCurrency(orderTotal)}</strong>
            </div>
          </Card>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            Não foi possível {isEditing ? "salvar" : "criar"} {recordArticle}: {error}
          </p>
        )}
        {statusError && !completionOpen && (
          <p className="form-error" role="alert">
            Não foi possível atualizar o status: {statusError}
          </p>
        )}
        {pdfError && (
          <p className="form-error" role="alert">
            {pdfError}
          </p>
        )}
        <div className="final-actions">
          <p>
            <b>
              {isFinalizedOrder
                ? "Esta ordem de serviço foi finalizada."
                : isEditing
                  ? `${recordSubject}, preservando o status atual.`
                  : `${recordSubject} com o status aberto pela API.`}
            </b>
            <small>
              {isFinalizedOrder
                ? "Os dados deste registro estão bloqueados para edição."
                : isEditing
                  ? "O identificador do registro será mantido."
                  : "A API registra o identificador e os itens informados."}
            </small>
          </p>
          <Button variant="secondary" type="button" onClick={() => navigate(listPage)}>
            {isFinalizedOrder ? "Voltar para ordens" : "Cancelar"}
          </Button>
          {isEditing && initialService && (
            <Button
              type="button"
              variant="secondary"
              disabled={generatingPdf}
              onClick={() => void downloadDocument()}
              title="O PDF usa os dados salvos; salve alterações antes de baixar."
            >
              {generatingPdf ? "Gerando PDF…" : `Baixar ${isBudget ? "orçamento" : "ordem"}`}
            </Button>
          )}
          {isBudget && isEditing && initialService?.status?.codigo === "ABERTO" && (
            <Button
              className="button--approve-budget"
              type="button"
              disabled={saving || clientsLoading}
              onClick={openBudgetApproval}
            >
              Aprovar orçamento
            </Button>
          )}
          {canStartOrder && (
            <Button
              type="button"
              disabled={saving}
              onClick={() => changeOrderStatus("EM_ANDAMENTO")}
            >
              Iniciar ordem
            </Button>
          )}
          {canResumeOrder && (
            <Button
              type="button"
              disabled={saving}
              onClick={() => changeOrderStatus("EM_ANDAMENTO")}
            >
              Retomar ordem
            </Button>
          )}
          {canMoveToWaitingParts && (
            <Button
              type="button"
              className="button--waiting-parts"
              disabled={saving}
              onClick={() => changeOrderStatus("AGUARD_PECAS")}
            >
              Aguardando peças
            </Button>
          )}
          {canFinalizeOrder && (
            <Button
              type="button"
              className="button--approve-budget"
              disabled={saving}
              onClick={() => {
                setStatusError(null);
                setCompletionOpen(true);
              }}
            >
              Finalizar
            </Button>
          )}
          {!isFinalizedOrder && (
            <Button type="submit" disabled={saving || clientsLoading}>
              {saving
                ? "Salvando…"
                : isEditing
                  ? "Salvar alterações"
                  : isBudget
                    ? "Criar orçamento"
                    : "Criar ordem de serviço"}
            </Button>
          )}
        </div>
      </form>
      {laborCostFormOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={() => {
            if (!savingLaborCost) setLaborCostFormOpen(false);
          }}
        >
          <section
            className="modal labor-cost-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-labor-cost-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fechar cadastro"
              disabled={savingLaborCost}
              onClick={() => setLaborCostFormOpen(false)}
            >
              ×
            </button>
            <h2 id="quick-labor-cost-title">Nova mão de obra</h2>
            <form onSubmit={submitLaborCost}>
              <p>Cadastre e adicione esta mão de obra {recordConnection}.</p>
              <Field
                label="Serviço * (até 100 caracteres)"
                name="servico"
                placeholder="Ex.: Troca de óleo"
                maxLength={100}
                required
              />
              <Field
                label="Observação (até 30 caracteres)"
                name="observacao"
                placeholder="Detalhes adicionais (opcional)"
                maxLength={30}
              />
              <Field
                label="Valor *"
                name="valor"
                type="number"
                min="0"
                step="0.01"
                placeholder="0,00"
                required
              />
              {laborCostFormError && (
                <p className="form-error" role="alert">
                  Não foi possível salvar a mão de obra: {laborCostFormError}
                </p>
              )}
              <div className="form-actions">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={savingLaborCost}
                  onClick={() => setLaborCostFormOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={savingLaborCost}>
                  {savingLaborCost ? "Salvando…" : "Salvar e adicionar"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
      {approvalOpen && initialService && (
        <BudgetApprovalModal
          budgetId={initialService.idServico}
          busy={saving}
          error={error}
          onApprove={approveBudget}
          onClose={() => {
            if (!saving) {
              setApprovalOpen(false);
              setError(null);
            }
          }}
        />
      )}
      {completionOpen && initialService && (
        <OrderCompletionModal
          busy={saving}
          currentStatus={currentStatus}
          error={statusError}
          scheduledDate={initialService.dataOrdem}
          onComplete={(payment, status) => changeOrderStatus(status, payment)}
          onMarkAwaitingPayment={async () => {
            await changeOrderStatus("AGUARDANDO_PAGAMENTO");
          }}
          onClose={() => {
            if (!saving) {
              setCompletionOpen(false);
              setStatusError(null);
            }
          }}
          serviceId={initialService.idServico}
        />
      )}
    </>
  );
}

export function NewVehiclePage({
  navigate,
  openModal,
  preferredClient,
  initialVehicle,
}: {
  navigate: (page: Page) => void;
  openModal: (content: ModalContent) => void;
  preferredClient: Client | null;
  initialVehicle?: (Vehicle & { cliente: Client }) | null;
}) {
  const isEditing = Boolean(initialVehicle);
  const defaultClient = initialVehicle?.cliente ?? preferredClient;
  const {
    data: clients,
    loading: clientsLoading,
    error: clientsError,
    reload: reloadClients,
  } = useApiData(`vehicle-clients-${defaultClient?.id ?? "default"}`, getClients);
  const [clientId, setClientId] = useState(() => String(defaultClient?.id ?? ""));
  const [clientTouched, setClientTouched] = useState(false);
  const preferredClientIsAvailable = clients?.some((client) => client.id === defaultClient?.id);
  const resolvedClientId = clientTouched
    ? clientId
    : preferredClientIsAvailable
      ? String(defaultClient?.id)
      : clientId || String(clients?.[0]?.id ?? "");
  const [plate, setPlate] = useState(initialVehicle?.placa ?? "");
  const [vehicle, setVehicle] = useState<VehicleRequest>(() => ({
    placa: initialVehicle?.placa ?? "",
    marca: initialVehicle?.marca ?? "",
    modelo: initialVehicle?.modelo ?? "",
    anoFabricacao: initialVehicle?.anoFabricacao ?? "",
    anoModelo: initialVehicle?.anoModelo ?? "",
    cor: initialVehicle?.cor ?? "",
    combustivel: initialVehicle?.combustivel ?? "",
  }));
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function lookUpPlate() {
    if (!plate.trim()) {
      setError("Informe a placa para consultar.");
      return;
    }
    setLookingUp(true);
    setError(null);
    try {
      const data = await lookupVehicleByPlate(plate);
      setVehicle((current) => ({ ...current, ...data, placa: data.placa || plate.trim() }));
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      setLookingUp(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resolvedClientId) {
      setError("Selecione o proprietário do veículo.");
      return;
    }
    if (!plate.trim()) {
      setError("Informe a placa do veículo.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const request = { ...vehicle, placa: plate.trim() };
      if (initialVehicle) {
        await updateVehicle(initialVehicle.cliente.id, initialVehicle.idVeiculo, request);
      } else {
        await createVehicle(Number(resolvedClientId), request);
      }
      navigate("vehicles");
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  function updateVehicleField(field: keyof VehicleRequest, value: string) {
    setVehicle((current) => ({ ...current, [field]: value }));
  }

  return (
    <>
      <PageTitle
        back={
          <button className="back" onClick={() => navigate("vehicles")}>
            ← Voltar para veículos
          </button>
        }
        title={isEditing ? "Editar veículo" : "Novo veículo"}
        subtitle={
          isEditing
            ? "Atualize os dados do veículo; o proprietário permanece vinculado."
            : "Consulte a placa, confira os dados e vincule o proprietário."
        }
      />
      {clientsError && (
        <div className="api-error" role="alert">
          <span>Não foi possível carregar os clientes: {clientsError}</span>
          <Button variant="secondary" onClick={reloadClients}>
            Tentar novamente
          </Button>
        </div>
      )}
      <Card className="plate-query">
        <h3>1. Informe a placa *</h3>
        <div>
          <input
            aria-label="Placa do veículo"
            value={plate}
            onChange={(event) => {
              const value = event.target.value.toUpperCase();
              setPlate(value);
              updateVehicleField("placa", value);
            }}
            placeholder="ABC-1D23"
          />
          <Button type="button" onClick={lookUpPlate} disabled={lookingUp}>
            {lookingUp ? "Consultando…" : "Consultar placa"}
          </Button>
          <span>Consulta os dados de placa pelo endpoint do backend.</span>
        </div>
        <small>
          Confira os campos retornados. Se não houver dados, você pode preencher manualmente.
        </small>
      </Card>
      <form onSubmit={submit}>
        <div className="form-aside-layout">
          <Card className="form-card vehicle-form">
            <h2>2. {isEditing ? "Edite" : "Confira"} os dados do veículo</h2>
            <p className="muted">Os campos podem ser revisados e corrigidos.</p>
            <div className="form-grid two">
              <Field
                label="Marca *"
                value={vehicle.marca}
                onChange={(event) => updateVehicleField("marca", event.target.value)}
                required
              />
              <Field
                label="Nome / modelo *"
                value={vehicle.modelo}
                onChange={(event) => updateVehicleField("modelo", event.target.value)}
                required
              />
            </div>
            <div className="form-grid four">
              <Field
                label="Ano fabricação"
                value={vehicle.anoFabricacao ?? ""}
                onChange={(event) => updateVehicleField("anoFabricacao", event.target.value)}
              />
              <Field
                label="Ano modelo"
                value={vehicle.anoModelo ?? ""}
                onChange={(event) => updateVehicleField("anoModelo", event.target.value)}
              />
              <Field
                label="Cor"
                value={vehicle.cor ?? ""}
                onChange={(event) => updateVehicleField("cor", event.target.value)}
              />
              <Field
                label="Combustível"
                value={vehicle.combustivel ?? ""}
                onChange={(event) => updateVehicleField("combustivel", event.target.value)}
                required
              />
            </div>
            <hr />
            <div className="card-title">
              <h2>{isEditing ? "Proprietário" : "3. Selecione o proprietário *"}</h2>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => openModal({ title: "Novo cliente", body: "", quickClient: true })}
                >
                  ＋ Novo cliente
                </button>
              )}
            </div>
            <label className="field">
              <span>Cliente</span>
              <select
                value={resolvedClientId}
                onChange={(event) => {
                  setClientTouched(true);
                  setClientId(event.target.value);
                }}
                required
                disabled={isEditing || clientsLoading || !clients?.length}
              >
                <option value="" disabled>
                  {clientsLoading ? "Carregando clientes…" : "Selecione um cliente"}
                </option>
                {(clients ?? []).map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.nome} · {client.celular}
                  </option>
                ))}
              </select>
            </label>
            {error && (
              <p className="form-error" role="alert">
                Não foi possível salvar o veículo: {error}
              </p>
            )}
            <div className="form-actions">
              <Button variant="secondary" type="button" onClick={() => navigate("vehicles")}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving || clientsLoading}>
                {saving ? "Salvando…" : isEditing ? "Salvar alterações" : "Salvar veículo"}
              </Button>
            </div>
          </Card>
          <Card className="guide-card">
            <h2>Menos digitação, mais agilidade</h2>
            <p>
              A consulta utiliza o endpoint de busca de placa implementado pela API. Os dados podem
              ser ajustados antes de salvar.
            </p>
            <hr />
            <h3>Não encontrou os dados?</h3>
            <p>Preencha os campos manualmente e salve normalmente.</p>
            <h3>{isEditing ? "Proprietário" : "Cliente ainda não cadastrado?"}</h3>
            <p>
              {isEditing
                ? "Este veículo permanece vinculado ao proprietário atual."
                : "Use Novo cliente para criar e selecionar o proprietário."}
            </p>
          </Card>
        </div>
      </form>
    </>
  );
}
