export type Page =
  | "login"
  | "dashboard"
  | "agenda"
  | "clients"
  | "new-client"
  | "edit-client"
  | "services"
  | "labor-costs"
  | "new-service"
  | "edit-service"
  | "budgets"
  | "new-budget"
  | "edit-budget"
  | "report"
  | "vehicles"
  | "new-vehicle"
  | "edit-vehicle";

export type Section =
  | "dashboard"
  | "agenda"
  | "clients"
  | "services"
  | "budgets"
  | "vehicles"
  | "laborCosts";

export interface ModalContent {
  title: string;
  body: string;
  quickClient?: boolean;
}
