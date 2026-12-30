import axios from "axios";

let activeLoadingOperations = 0;
const trackedRequests = new WeakMap<object, () => void>();
const loadingSubscribers = new Set<() => void>();
let reauthenticationPromise: Promise<void> | null = null;

export function subscribeToApiLoading(subscriber: () => void): () => void {
  loadingSubscribers.add(subscriber);
  return () => loadingSubscribers.delete(subscriber);
}

export function getApiLoadingSnapshot(): boolean {
  return activeLoadingOperations > 0;
}

export function startGlobalLoading(): () => void {
  activeLoadingOperations += 1;
  notifyLoadingSubscribers();
  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    activeLoadingOperations = Math.max(0, activeLoadingOperations - 1);
    notifyLoadingSubscribers();
  };
}

function notifyLoadingSubscribers() {
  for (const subscriber of loadingSubscribers) {
    subscriber();
  }
}

function finishTrackedRequest(config?: object) {
  if (!config) return;
  const finish = trackedRequests.get(config);
  if (!finish) return;
  trackedRequests.delete(config);
  finish();
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "https://servix-api-en0u.onrender.com",
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = window.sessionStorage.getItem("servix-token");
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  trackedRequests.set(config, startGlobalLoading());
  return config;
});

api.interceptors.response.use(
  (response) => {
    finishTrackedRequest(response.config);
    return response;
  },
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      finishTrackedRequest(error.config);
    }
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      error.config &&
      !error.config.url?.includes("/auth/login") &&
      !error.config.url?.includes("/auth/revalidate")
    ) {
      const config = error.config as typeof error.config & { _retry?: boolean };
      if (!config._retry) {
        config._retry = true;
        return reauthenticate().then(() => {
          config.headers?.set(
            "Authorization",
            `Bearer ${window.sessionStorage.getItem("servix-token")}`,
          );
          return api(config);
        });
      }
    }
    return Promise.reject(error);
  },
);

function reauthenticate(): Promise<void> {
  if (reauthenticationPromise) return reauthenticationPromise;

  reauthenticationPromise = new Promise<void>((resolve, reject) => {
    window.dispatchEvent(
      new CustomEvent("servix:reauthenticate", {
        detail: { resolve, reject },
      }),
    );
  }).finally(() => {
    reauthenticationPromise = null;
  });

  return reauthenticationPromise;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
}

export interface Client {
  id: number;
  nome: string;
  celular: string;
  cpfCnpj?: string | null;
  email?: string | null;
  cep?: string | null;
  cidade?: string | null;
  rua?: string | null;
  numero?: string | null;
  bairro?: string | null;
}

export interface ClientRequest extends Omit<Client, "id"> {}

export interface Vehicle {
  idVeiculo: number;
  placa?: string | null;
  marca: string;
  modelo: string;
  anoModelo?: string | null;
  anoFabricacao?: string | null;
  cor?: string | null;
  combustivel?: string | null;
}

export interface VehicleRequest extends Omit<Vehicle, "idVeiculo"> {}

export interface ServiceItem {
  id?: number;
  descricao: string;
  quantidade: number;
  valorUnidade: number;
  valorTotal: number;
}

export interface Service {
  idServico: number;
  cliente: Client;
  veiculo: Vehicle;
  status: { codigo: string; descricao?: string | null };
  tipoServico: string;
  valorMaoDeObra: number;
  dataOrdem?: string | null;
  dataOrcamento?: string | null;
  dataFinalizado?: string | null;
  observacao?: string | null;
  itensServico: ServiceItem[];
  custosMaoDeObra?: LaborCost[];
}

export interface AgendaItem {
  idServico: number;
  tipoServico: "ORCAMENTO" | "ORDEM";
  data: string;
  clienteNome?: string | null;
  veiculoDescricao?: string | null;
  statusCodigo: string;
  statusDescricao?: string | null;
  descricao?: string | null;
}

export type ServiceKind = "ORCAMENTO" | "ORDEM";
export type ServiceStatusCode =
  | "ABERTO"
  | "EM_ANDAMENTO"
  | "AGUARD_PECAS"
  | "CANCELADO"
  | "AGUARDANDO_PAGAMENTO"
  | "PAGO"
  | "PAGO_NAO_ENTREGUE"
  | "FINALIZADO"
  | "FINALIZADO_N_PAGO";

export type ServiceRequest = Omit<
  Service,
  "idServico" | "tipoServico" | "dataOrdem" | "dataOrcamento" | "custosMaoDeObra" | "observacao"
> & {
  tipoServico: ServiceKind;
  dataOrdem?: string;
  dataOrcamento?: string;
  custosMaoDeObraIds: number[];
  observacao: string;
};

export function getServiceStatusLabel(service: Pick<Service, "status">): string {
  const code = service.status?.codigo;
  const labels: Record<string, string> = {
    ABERTO: "Aguardando",
    EM_ANDAMENTO: "Em andamento",
    AGUARD_PECAS: "Aguardando peças",
    FINALIZADO: "Finalizado e pago",
    FINALIZADO_N_PAGO: "Finalizado, aguardando pagamento",
    CANCELADO: "Cancelado",
    AGUARDANDO_PAGAMENTO: "Aguardando pagamento",
    PAGO: "Pago",
    PAGO_NAO_ENTREGUE: "Pago e não entregue",
  };
  return labels[code ?? ""] ?? service.status?.descricao ?? code ?? "Sem status";
}

export interface CashMovement {
  id: number;
  valor: number;
  descricao: string;
  data: string;
  tipoMovimentacao: CashMovementType;
  idServico?: number | null;
}

export type CashMovementType = "ENTRADA" | "SAIDA" | "REPASSE_FORNECEDOR";
export type CashMovementRequest = Omit<CashMovement, "id">;

export interface ServicePaymentRequest {
  formaPagamento: "PIX" | "DINHEIRO";
  valorRecebido: number;
}

export interface ServicePaymentBalance {
  valorTotal: number;
  valorPago: number;
  saldoDevedor: number;
}

export interface ServicePaymentResult extends ServicePaymentRequest {
  statusCodigo: string;
  valorAplicado: number;
  troco: number;
  saldoDevedor: number;
}

export interface LaborCost {
  id: number;
  servico: string;
  observacao?: string | null;
  valor: number;
}

export type LaborCostRequest = Omit<LaborCost, "id">;

interface SpringPage<T> {
  content: T[];
  totalPages: number;
  number: number;
}

export async function getClients(): Promise<Client[]> {
  const { data } = await api.get<Client[]>("/clientes");
  return data;
}

export async function getVehiclesForClient(clientId: number): Promise<Vehicle[]> {
  const { data } = await api.get<Vehicle[]>(`/clientes/${clientId}/veiculos`);
  return data;
}

export async function lookupVehicleByPlate(plate: string): Promise<Partial<VehicleRequest>> {
  const { data } = await api.post<Partial<VehicleRequest>>("/placa", { placa: plate.trim() });
  return data;
}

export async function getVehicles(): Promise<(Vehicle & { cliente: Client })[]> {
  const clients = await getClients();
  const vehiclesByClient = await Promise.all(
    clients.map(async (cliente) => ({
      cliente,
      veiculos: await getVehiclesForClient(cliente.id),
    })),
  );
  return vehiclesByClient.flatMap(({ cliente, veiculos }) =>
    veiculos.map((veiculo) => ({ ...veiculo, cliente })),
  );
}

export async function getServices(): Promise<Service[]> {
  const clients = await getClients();
  const servicesByClient = await Promise.all(
    clients.map(async (cliente) => {
      const { data } = await api.get<Service[]>(`/servicos/cliente/${cliente.id}`);
      return data;
    }),
  );
  return servicesByClient.flat();
}

export async function getAgenda(data: string): Promise<AgendaItem[]> {
  const { data: agenda } = await api.get<AgendaItem[]>("/servicos/agenda", { params: { data } });
  return agenda;
}

export async function getLaborCosts(): Promise<LaborCost[]> {
  const { data } = await api.get<LaborCost[]>("/custos-servico");
  return data;
}

export async function getCashMovements(month: number, year: number): Promise<CashMovement[]> {
  const pageSize = 100;
  const firstPage = await api.get<SpringPage<CashMovement>>("/caixa", {
    params: { mes: month, ano: year, page: 0, size: pageSize, sort: "dataMovimentacao,desc" },
  });
  const movements = [...firstPage.data.content];

  for (let page = 1; page < firstPage.data.totalPages; page += 1) {
    const { data } = await api.get<SpringPage<CashMovement>>("/caixa", {
      params: { mes: month, ano: year, page, size: pageSize, sort: "dataMovimentacao,desc" },
    });
    movements.push(...data.content);
  }

  return movements;
}

export async function createClient(request: ClientRequest): Promise<Client> {
  const { data } = await api.post<Client>("/clientes", request);
  return data;
}

export async function updateClient(id: number, request: ClientRequest): Promise<Client> {
  const { data } = await api.put<Client>(`/clientes/${id}`, request);
  return data;
}

export async function deleteClient(id: number): Promise<void> {
  await api.delete(`/clientes/${id}`);
}

function normalizeVehicleRequest(request: VehicleRequest): VehicleRequest {
  return {
    ...request,
    placa: request.placa?.trim() || undefined,
    marca: request.marca.trim(),
    modelo: request.modelo.trim(),
    anoModelo: request.anoModelo?.trim() || undefined,
    anoFabricacao: request.anoFabricacao?.trim() || undefined,
    cor: request.cor?.trim() || undefined,
    combustivel: request.combustivel?.trim() || undefined,
  };
}

export async function createVehicle(clientId: number, request: VehicleRequest): Promise<Vehicle> {
  const { data } = await api.post<Vehicle>(
    `/clientes/${clientId}/veiculo`,
    normalizeVehicleRequest(request),
  );
  return data;
}

export async function updateVehicle(
  clientId: number,
  vehicleId: number,
  request: VehicleRequest,
): Promise<Vehicle> {
  const { data } = await api.put<Vehicle>(
    `/clientes/${clientId}/veiculo/${vehicleId}`,
    normalizeVehicleRequest(request),
  );
  return data;
}

export async function deleteVehicle(clientId: number, vehicleId: number): Promise<void> {
  await api.delete(`/clientes/${clientId}/veiculo/${vehicleId}`);
}

export async function createService(request: ServiceRequest): Promise<number> {
  const { data } = await api.post<number>("/servicos", request);
  return data;
}

export async function updateService(id: number, request: ServiceRequest): Promise<void> {
  await api.put(`/servicos/${id}`, request);
}

export async function getServicePaymentBalance(id: number): Promise<ServicePaymentBalance> {
  const { data } = await api.get<ServicePaymentBalance>(`/servicos/${id}/saldo-pagamento`);
  return data;
}

export async function updateServiceStatus(
  id: number,
  codigoStatus: ServiceStatusCode,
  payment?: ServicePaymentRequest,
): Promise<ServicePaymentResult | void> {
  const { data } = await api.put<ServicePaymentResult | undefined>(
    `/servicos/${id}/status/${codigoStatus}`,
    payment,
  );
  return data;
}

export async function deleteService(id: number): Promise<void> {
  await api.delete(`/servicos/${id}`);
}

export async function createLaborCost(request: LaborCostRequest): Promise<LaborCost> {
  const { data } = await api.post<LaborCost>("/custos-servico", request);
  return data;
}

export async function updateLaborCost(id: number, request: LaborCostRequest): Promise<void> {
  await api.put(`/custos-servico/${id}`, request);
}

export async function deleteLaborCost(id: number): Promise<void> {
  await api.delete(`/custos-servico/${id}`);
}

export async function createCashMovement(request: CashMovementRequest): Promise<number> {
  const { data } = await api.post<number>("/caixa", request);
  return data;
}

export async function updateCashMovement(id: number, request: CashMovementRequest): Promise<void> {
  await api.put(`/caixa/${id}`, request);
}

export async function deleteCashMovement(id: number): Promise<void> {
  await api.delete(`/caixa/${id}`);
}

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError<{ message?: string; error?: string }>(error)) {
    return (
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      "Não foi possível comunicar com a API."
    );
  }

  return error instanceof Error ? error.message : "Ocorreu um erro inesperado.";
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("pt-BR");
}

export function formatTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function toLocalDateTime(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
}

export function getMovementKind(type: string): "income" | "expense" {
  const normalized = type
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  return normalized.includes("ENTRADA") || normalized.includes("RECEITA") ? "income" : "expense";
}
