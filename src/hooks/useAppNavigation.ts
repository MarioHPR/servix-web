import { useCallback, useState } from "react";
import type { ModalContent, Page } from "../types/navigation";

const pages = [
  "login",
  "dashboard",
  "agenda",
  "clients",
  "new-client",
  "edit-client",
  "services",
  "labor-costs",
  "new-service",
  "edit-service",
  "budgets",
  "new-budget",
  "edit-budget",
  "report",
  "vehicles",
  "new-vehicle",
  "edit-vehicle",
] as const satisfies readonly Page[];

function isPage(value: string | null): value is Page {
  return value !== null && pages.some((page) => page === value);
}

export function useAppNavigation() {
  const [page, setPageState] = useState<Page>(() => {
    const savedPage = window.sessionStorage.getItem("servix-page");
    return isPage(savedPage) ? savedPage : "login";
  });
  const [modal, setModal] = useState<ModalContent | null>(null);

  const setPage = useCallback((next: Page) => {
    setModal(null);
    window.sessionStorage.setItem("servix-page", next);
    setPageState(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return { page, setPage, modal, setModal };
}
