export default function GlobalLoadingOverlay() {
  return (
    <div className="global-loading-overlay" role="status" aria-live="polite">
      <div className="global-loading-indicator">
        <span className="global-loading-spinner" aria-hidden="true" />
        <span>Carregando...</span>
      </div>
    </div>
  );
}
