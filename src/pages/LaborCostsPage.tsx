import { useState, type FormEvent } from "react";
import { Button, Card, Field, PageTitle } from "../components/ui";
import { useApiData } from "../hooks/useApiData";
import {
  createLaborCost,
  deleteLaborCost,
  formatCurrency,
  getApiErrorMessage,
  getLaborCosts,
  updateLaborCost,
  type LaborCost,
  type LaborCostRequest,
} from "../services/api";

export default function LaborCostsPage() {
  const { data: laborCosts, loading, error, reload } = useApiData("labor-costs", getLaborCosts);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCost, setEditingCost] = useState<LaborCost | null>(null);
  const [pendingDelete, setPendingDelete] = useState<LaborCost | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filteredCosts = (laborCosts ?? []).filter((cost) =>
    [cost.servico, cost.observacao].some((value) =>
      value?.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")),
    ),
  );

  function openForm(cost?: LaborCost) {
    setEditingCost(cost ?? null);
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingCost(null);
    setFormError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const request: LaborCostRequest = {
      servico: String(form.get("servico")).trim(),
      observacao: String(form.get("observacao") || "").trim(),
      valor: Number(form.get("valor")),
    };

    setSaving(true);
    setFormError(null);
    try {
      if (editingCost) {
        await updateLaborCost(editingCost.id, request);
      } else {
        await createLaborCost(request);
      }
      closeForm();
      reload();
    } catch (cause) {
      setFormError(getApiErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteLaborCost(pendingDelete.id);
      setPendingDelete(null);
      reload();
    } catch (cause) {
      setDeleteError(getApiErrorMessage(cause));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageTitle
        title="Mão de obra"
        subtitle="Cadastre e mantenha os custos de mão de obra dos serviços."
        action={<Button onClick={() => openForm()}>＋ Novo custo</Button>}
      />
      <Card className="list-card">
        <div className="list-toolbar">
          <label className="search">
            <img src="/assets/61004.svg" alt="" />
            <input
              aria-label="Buscar custos de mão de obra"
              placeholder="Buscar por serviço ou observação"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <span>{laborCosts?.length ?? 0} custos cadastrados</span>
        </div>
        {loading && <p className="api-state" role="status">Carregando dados da API…</p>}
        {error && (
          <div role="alert" className="api-error">
            <span>Não foi possível carregar os dados: {error}</span>
            <Button variant="secondary" onClick={reload}>
              Tentar novamente
            </Button>
          </div>
        )}
        {!loading && !error && (
          <>
            <div className="table labor-cost-table">
              <div className="table-head">
                <span>SERVIÇO</span>
                <span>OBSERVAÇÃO</span>
                <span>VALOR</span>
                <span>AÇÕES</span>
              </div>
              {filteredCosts.map((cost) => (
                <div className="table-row" key={cost.id}>
                  <span>{cost.servico}</span>
                  <span>{cost.observacao || "—"}</span>
                  <strong>{formatCurrency(Number(cost.valor))}</strong>
                  <span className="labor-cost-actions">
                    <button type="button" onClick={() => openForm(cost)}>
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingDelete(cost);
                        setDeleteError(null);
                      }}
                    >
                      Excluir
                    </button>
                  </span>
                </div>
              ))}
              {filteredCosts.length === 0 && (
                <p className="api-state">
                  {search ? "Nenhum custo corresponde à busca." : "Nenhum custo cadastrado."}
                </p>
              )}
            </div>
            <div className="list-footer">
              <span>
                {filteredCosts.length} de {laborCosts?.length ?? 0} custos
              </span>
            </div>
          </>
        )}
      </Card>
      {formOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={() => {
            if (!saving) closeForm();
          }}
        >
          <section
            className="modal labor-cost-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="labor-cost-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fechar formulário"
              disabled={saving}
              onClick={closeForm}
            >
              ×
            </button>
            <h2 id="labor-cost-modal-title">
              {editingCost ? "Editar custo de mão de obra" : "Novo custo de mão de obra"}
            </h2>
            <form key={editingCost?.id ?? "new"} onSubmit={submit}>
              <p>Informe o serviço e o valor correspondente.</p>
              <Field
                label="Serviço * (até 100 caracteres)"
                name="servico"
                placeholder="Ex.: Troca de óleo"
                defaultValue={editingCost?.servico ?? ""}
                maxLength={100}
                required
              />
              <Field
                label="Observação (até 30 caracteres)"
                name="observacao"
                placeholder="Detalhes adicionais (opcional)"
                defaultValue={editingCost?.observacao ?? ""}
                maxLength={30}
              />
              <Field
                label="Valor *"
                name="valor"
                type="number"
                min="0"
                step="0.01"
                placeholder="0,00"
                defaultValue={editingCost?.valor ?? ""}
                required
              />
              {formError && (
                <p className="form-error" role="alert">
                  Não foi possível salvar o custo: {formError}
                </p>
              )}
              <div className="form-actions">
                <Button type="button" variant="secondary" disabled={saving} onClick={closeForm}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Salvando…" : editingCost ? "Salvar alterações" : "Salvar custo"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
      {pendingDelete && (
        <div
          className="modal-backdrop"
          onMouseDown={() => {
            if (!deleting) setPendingDelete(null);
          }}
        >
          <section
            className="modal labor-cost-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-labor-cost-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Fechar confirmação"
              disabled={deleting}
              onClick={() => setPendingDelete(null)}
            >
              ×
            </button>
            <h2 id="delete-labor-cost-title">Excluir custo?</h2>
            <p>
              Confirma a exclusão do custo de mão de obra <strong>{pendingDelete.servico}</strong>?
              Esta ação não pode ser desfeita.
            </p>
            {deleteError && (
              <p className="form-error" role="alert">
                Não foi possível excluir o custo: {deleteError}
              </p>
            )}
            <div className="form-actions">
              <Button
                type="button"
                variant="secondary"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                Cancelar
              </Button>
              <Button type="button" disabled={deleting} onClick={confirmDelete}>
                {deleting ? "Excluindo…" : "Excluir custo"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
