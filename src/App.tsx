import { useEffect, useState, useSyncExternalStore } from "react";
import { useAppNavigation } from "./hooks/useAppNavigation";
import { useAuth } from "./app/AuthProvider";
import AppLayout from "./layouts/AppLayout";
import Modal from "./components/Modal";
import GlobalLoadingOverlay from "./components/GlobalLoadingOverlay";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import AgendaPage from "./pages/AgendaPage";
import ReportPage from "./pages/ReportPage";
import { ClientsPage, ServicesPage, VehiclesPage } from "./pages/ListPages";
import LaborCostsPage from "./pages/LaborCostsPage";
import { NewClientPage, NewServicePage, NewVehiclePage } from "./pages/FormPages";
import type { Section } from "./types/navigation";
import {
  getApiLoadingSnapshot,
  subscribeToApiLoading,
  type Client,
  type Service,
  type Vehicle,
} from "./services/api";

type EditingRecord =
  | { kind: "client"; value: Client }
  | { kind: "vehicle"; value: Vehicle & { cliente: Client } }
  | { kind: "service"; value: Service };

function EditRecordUnavailable({
  label,
  back,
  navigate,
}: {
  label: string;
  back: "clients" | "vehicles" | "services" | "budgets";
  navigate: (page: "clients" | "vehicles" | "services" | "budgets") => void;
}) {
  return (
    <div className="api-error" role="alert">
      <span>Selecione um registro na listagem de {label} para editá-lo.</span>
      <button type="button" onClick={() => navigate(back)}>
        Voltar à listagem
      </button>
    </div>
  );
}

export default function App() {
  const { page, setPage, modal, setModal } = useAppNavigation();
  const { authenticated, signIn, signOut } = useAuth();
  const isLoading = useSyncExternalStore(subscribeToApiLoading, getApiLoadingSnapshot, () => false);
  const [preferredClient, setPreferredClient] = useState<Client | null>(null);
  const [editingRecord, setEditingRecord] = useState<EditingRecord | null>(null);
  const openModal = setModal;

  useEffect(() => {
    if (!authenticated && page !== "login") setPage("login");
  }, [authenticated, page, setPage]);

  function editClient(client: Client) {
    setEditingRecord({ kind: "client", value: client });
    setPage("edit-client");
  }

  function editVehicle(vehicle: Vehicle & { cliente: Client }) {
    setEditingRecord({ kind: "vehicle", value: vehicle });
    setPage("edit-vehicle");
  }

  function editService(service: Service) {
    setEditingRecord({ kind: "service", value: service });
    setPage(service.tipoServico === "ORCAMENTO" ? "edit-budget" : "edit-service");
  }

  if (page === "login" || !authenticated)
    return (
      <>
        <LoginPage navigate={setPage} openModal={openModal} onLogin={signIn} />
        {modal && (
          <Modal
            content={modal}
            close={() => setModal(null)}
            onQuickClientCreated={setPreferredClient}
          />
        )}
        {isLoading && <GlobalLoadingOverlay />}
      </>
    );
  if (page === "report")
    return (
      <>
        <ReportPage navigate={setPage} />
        {isLoading && <GlobalLoadingOverlay />}
      </>
    );

  const active: Section =
    page === "agenda"
      ? "agenda"
      : page === "labor-costs"
        ? "laborCosts"
        : page.includes("client")
          ? "clients"
          : page.includes("vehicle")
            ? "vehicles"
            : page.includes("budget")
              ? "budgets"
              : page.includes("service")
                ? "services"
                : "dashboard";
  const content = {
    dashboard: <DashboardPage navigate={setPage} />,
    agenda: <AgendaPage />,
    clients: <ClientsPage navigate={setPage} onEdit={editClient} />,
    "new-client": <NewClientPage navigate={setPage} />,
    "edit-client":
      editingRecord?.kind === "client" ? (
        <NewClientPage navigate={setPage} initialClient={editingRecord.value} />
      ) : (
        <EditRecordUnavailable label="clientes" back="clients" navigate={setPage} />
      ),
    services: <ServicesPage navigate={setPage} onEdit={editService} mode="orders" />,
    "labor-costs": <LaborCostsPage />,
    budgets: <ServicesPage navigate={setPage} onEdit={editService} mode="budgets" />,
    "new-service": (
      <NewServicePage
        kind="ORDEM"
        navigate={setPage}
        openModal={openModal}
        preferredClient={preferredClient}
      />
    ),
    "edit-service":
      editingRecord?.kind === "service" ? (
        <NewServicePage
          kind="ORDEM"
          navigate={setPage}
          openModal={openModal}
          preferredClient={editingRecord.value.cliente}
          initialService={editingRecord.value}
        />
      ) : (
        <EditRecordUnavailable label="ordens de serviço" back="services" navigate={setPage} />
      ),
    "new-budget": (
      <NewServicePage
        kind="ORCAMENTO"
        navigate={setPage}
        openModal={openModal}
        preferredClient={preferredClient}
      />
    ),
    "edit-budget":
      editingRecord?.kind === "service" ? (
        <NewServicePage
          kind="ORCAMENTO"
          navigate={setPage}
          openModal={openModal}
          preferredClient={editingRecord.value.cliente}
          initialService={editingRecord.value}
        />
      ) : (
        <EditRecordUnavailable label="orçamentos" back="budgets" navigate={setPage} />
      ),
    vehicles: <VehiclesPage navigate={setPage} onEdit={editVehicle} />,
    "new-vehicle": (
      <NewVehiclePage navigate={setPage} openModal={openModal} preferredClient={preferredClient} />
    ),
    "edit-vehicle":
      editingRecord?.kind === "vehicle" ? (
        <NewVehiclePage
          navigate={setPage}
          openModal={openModal}
          preferredClient={editingRecord.value.cliente}
          initialVehicle={editingRecord.value}
        />
      ) : (
        <EditRecordUnavailable label="veículos" back="vehicles" navigate={setPage} />
      ),
  }[page];

  return (
    <>
      <AppLayout
        active={active}
        navigate={(next) => {
          if (next === "login") {
            signOut();
            setPage("login");
          } else {
            setPage(next);
          }
        }}
      >
        {content}
      </AppLayout>
      {modal && (
        <Modal
          content={modal}
          close={() => setModal(null)}
          onQuickClientCreated={setPreferredClient}
        />
      )}
      {isLoading && <GlobalLoadingOverlay />}
    </>
  );
}
