import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { classNames } from "../utils/classNames";

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  return (
    <button className={classNames("button", `button--${variant}`, className)} {...props}>
      {children}
    </button>
  );
}

export function Field({
  label,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={classNames("field", className)}>
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={classNames("card", className)}>{children}</section>;
}

export function PageTitle({
  title,
  subtitle,
  action,
  back,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header className="page-title">
      <div>
        {back}
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </header>
  );
}

export function Status({ children }: { children: string }) {
  const kind = ["Concluído", "Pago", "Finalizado e pago"].includes(children)
    ? "done"
    : [
          "Aguardando",
          "Aguardando pagamento",
          "Finalizado, aguardando pagamento",
          "Aguardando peças",
          "Cancelado",
          "Pago e não entregue",
        ].includes(children)
      ? "waiting"
      : "progress";
  return <span className={`status status--${kind}`}>{children}</span>;
}

export function Pagination({ onClick }: { onClick: () => void }) {
  return (
    <div className="pagination">
      {["‹", "1", "2", "3", "›"].map((value) => (
        <button className={value === "1" ? "active" : ""} key={value} onClick={onClick}>
          {value}
        </button>
      ))}
    </div>
  );
}
