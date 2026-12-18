import type { ReactNode } from "react";
import { appConfig } from "../app/config";
import type { Page, Section } from "../types/navigation";

export default function AppLayout({
  active,
  navigate,
  children,
}: {
  active: Section;
  navigate: (page: Page) => void;
  children: ReactNode;
}) {
  const item = (
    section: Section,
    label: string,
    icon: string,
    page: Page,
    selected = active === section,
  ) => (
    <button className={`nav-item ${selected ? "active" : ""}`} onClick={() => navigate(page)}>
      <img src={`${appConfig.assetPath}/${icon}`} alt="" />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <button className="brand" onClick={() => navigate("dashboard")}>
            <img src={`${appConfig.assetPath}/ad872.png`} alt={appConfig.name} />
          </button>
          <nav>
            {item(
              "dashboard",
              "Visão geral",
              active === "dashboard" ? "5df28.svg" : "e5899.svg",
              "dashboard",
            )}
            <button
              className={`nav-item ${active === "agenda" ? "active" : ""}`}
              onClick={() => navigate("agenda")}
            >
              <span className="nav-calendar-icon" aria-hidden="true">
                ▦
              </span>
              <span>Agenda</span>
            </button>
            {item(
              "clients",
              "Clientes",
              active === "clients" ? "3e973.svg" : "427c2.svg",
              "clients",
            )}
            {item(
              "vehicles",
              "Veículos",
              active === "vehicles" ? "d65a7.svg" : "ca675.svg",
              "vehicles",
            )}
            {item(
              "services",
              "Serviços",
              active === "services" || active === "budgets" || active === "laborCosts"
                ? "3ae2d.svg"
                : "aa493.svg",
              "services",
              active === "services" || active === "budgets" || active === "laborCosts",
            )}
            <button
              className={`subnav ${active === "services" ? "active" : ""}`}
              onClick={() => navigate("services")}
            >
              Ordem Serviço
            </button>
            <button
              className={`subnav ${active === "budgets" ? "active" : ""}`}
              onClick={() => navigate("budgets")}
            >
              Orçamentos
            </button>
            <button
              className={`subnav labor-cost-subnav ${active === "laborCosts" ? "active" : ""}`}
              onClick={() => navigate("labor-costs")}
            >
              Mão de obra
            </button>
          </nav>
        </div>
        <div className="session">
          <small>GESTÃO DA OFICINA</small>
          <button onClick={() => navigate("login")}>
            <img src={`${appConfig.assetPath}/cd1e8.svg`} alt="" /> Sair da conta
          </button>
        </div>
      </aside>
      <main className="workspace">{children}</main>
    </div>
  );
}
