"use client";

import * as React from "react";
import { Trash2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useCltDistribution } from "@/hooks/useCltDistribution";
import { formatCurrencyBRL, formatBRLFromCents } from "@/lib/finance/format";
import { PageHeader } from "@/components/ui/PageHeader";

// ─── Inline editable money cell ───────────────────────────────────────────────

function EditableMoneyCell({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [raw, setRaw] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  function startEdit() {
    setRaw(String(Math.round(value * 100)));
    setEditing(true);
    setTimeout(() => inputRef.current?.select(), 0);
  }

  function commit() {
    const digits = raw.replace(/\D/g, "");
    onChange(digits ? parseInt(digits, 10) / 100 : 0);
    setEditing(false);
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-right text-sm dark:border-slate-600 dark:bg-slate-800"
        value={formatBRLFromCents(parseInt(raw || "0", 10))}
        onChange={(e) => setRaw(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
        autoFocus
      />
    );
  }

  return (
    <button
      type="button"
      onClick={startEdit}
      className="w-full cursor-text rounded px-2 py-1 text-right text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
      title="Clique para editar"
    >
      {formatCurrencyBRL(value)}
    </button>
  );
}

// ─── Inline editable text cell ────────────────────────────────────────────────

function EditableTextCell({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(value);

  function commit() {
    if (draft.trim()) onChange(draft.trim());
    setEditing(false);
  }

  if (editing) {
    return (
      <input
        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800"
        value={draft}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => { setDraft(value); setEditing(true); }}
      className="w-full cursor-text rounded px-2 py-1 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
      title="Clique para editar"
    >
      {value}
    </button>
  );
}

// ─── Confirm delete modal ─────────────────────────────────────────────────────

function ConfirmDeleteModal({
  categoryName,
  onCancel,
  onConfirm,
}: {
  categoryName: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
          <Trash2 className="h-5 w-5 text-red-600 dark:text-red-400" aria-hidden />
        </div>
        <h2 className="mt-3 text-base font-semibold">Excluir categoria</h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          Tem certeza que deseja excluir{" "}
          <span className="font-medium text-slate-700 dark:text-slate-200">&quot;{categoryName}&quot;</span>?
          Todos os itens desta categoria também serão removidos. Esta ação não pode ser desfeita.
        </p>
        <div className="mt-6 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onCancel}>
            Cancelar
          </Button>
          <Button
            className="flex-1 bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:text-white dark:hover:bg-red-700"
            onClick={onConfirm}
          >
            Excluir
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Add Allocation Modal (new category + first item) ─────────────────────────

function AddCategoryModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (category: string, description: string, value: number) => void;
}) {
  const [category, setCategory] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [cents, setCents] = React.useState(0);

  function handleMoneyChange(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, "");
    setCents(digits ? parseInt(digits, 10) : 0);
  }

  function submit() {
    if (!category.trim() || !description.trim()) return;
    onSave(category.trim(), description.trim(), cents / 100);
  }

  const inputBase =
    "w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-slate-500";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <h2 className="mb-4 text-base font-semibold">Adicionar alocação</h2>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Categoria
            </label>
            <input
              autoFocus
              className={inputBase}
              placeholder="Ex: Moradia, Transporte…"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Descrição
            </label>
            <input
              className={inputBase}
              placeholder="Ex: Aluguel, Gasolina…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Valor
            </label>
            <input
              className={inputBase + " text-right"}
              value={formatBRLFromCents(cents)}
              onChange={handleMoneyChange}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              inputMode="numeric"
            />
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            className="flex-1"
            onClick={submit}
            disabled={!category.trim() || !description.trim()}
          >
            Adicionar
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Add Item Modal ────────────────────────────────────────────────────────────

function AddItemModal({
  categoryName,
  onClose,
  onSave,
}: {
  categoryName: string;
  onClose: () => void;
  onSave: (description: string, value: number) => void;
}) {
  const [description, setDescription] = React.useState("");
  const [cents, setCents] = React.useState(0);

  function handleMoneyChange(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, "");
    setCents(digits ? parseInt(digits, 10) : 0);
  }

  function submit() {
    if (!description.trim()) return;
    onSave(description.trim(), cents / 100);
  }

  const inputBase =
    "w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:focus:border-slate-500";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <h2 className="mb-1 text-base font-semibold">Adicionar item</h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">{categoryName}</p>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Descrição
            </label>
            <input
              autoFocus
              className={inputBase}
              placeholder="Ex: Aluguel, Gasolina…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Valor
            </label>
            <input
              className={inputBase + " text-right"}
              value={formatBRLFromCents(cents)}
              onChange={handleMoneyChange}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              inputMode="numeric"
            />
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button className="flex-1" onClick={submit} disabled={!description.trim()}>
            Adicionar
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function CltDistributionClient() {
  const [addCategoryOpen, setAddCategoryOpen] = React.useState(false);
  const [addItemTarget, setAddItemTarget] = React.useState<{ id: string; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; name: string } | null>(null);

  const {
    salary,
    receipts,
    categories,
    loading,
    addReceipt,
    saveReceipt,
    removeReceipt,
    setItemReceipt,
    saveItemValue,
    saveItemDescription,
    addCategory,
    addItemToCategory,
    removeItem,
    removeCategory,
  } = useCltDistribution();

  // ── Totals ─────────────────────────────────────────────────────────────────

  const totalAllocated = React.useMemo(
    () => categories.reduce((sum, cat) => sum + cat.items.reduce((s, i) => s + i.value, 0), 0),
    [categories],
  );

  const gastoLivre = salary - totalAllocated;

  // Alocado por recebimento; itens sem recebimento (ou com recebimento apagado) ficam em "sem definir".
  const { byReceipt, unassigned } = React.useMemo(() => {
    const ids = new Set(receipts.map((r) => r.id));
    const map = new Map<string, number>();
    let none = 0;
    for (const cat of categories) {
      for (const it of cat.items) {
        if (it.receiptId && ids.has(it.receiptId)) map.set(it.receiptId, (map.get(it.receiptId) ?? 0) + it.value);
        else none += it.value;
      }
    }
    return { byReceipt: map, unassigned: none };
  }, [categories, receipts]);

  const multiReceipts = receipts.length > 1;

  function pct(value: number) {
    if (salary <= 0) return "—";
    return `${Math.round((value / salary) * 100)}%`;
  }

  // ── Handlers ───────────────────────────────────────────────────────────────

  async function handleAddCategory(catName: string, desc: string, val: number) {
    setAddCategoryOpen(false);
    await addCategory(catName, desc, val);
  }

  async function handleAddItem(desc: string, val: number) {
    if (!addItemTarget) return;
    setAddItemTarget(null);
    await addItemToCategory(addItemTarget.id, desc, val);
  }

  async function handleConfirmDeleteCategory() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await removeCategory(id);
  }

  async function handleAddReceipt() {
    await addReceipt(receipts.length === 0 ? "Salário" : `Recebimento ${receipts.length + 1}`, 0);
  }

  async function handleDeleteReceipt(id: string, name: string) {
    if (!window.confirm(`Excluir o recebimento "${name}"? Os itens ligados a ele ficam sem definir.`)) return;
    await removeReceipt(id);
  }

  async function handleDeleteItem(itemId: string, catId: string, desc: string) {
    if (!window.confirm(`Excluir o item "${desc}"?`)) return;
    await removeItem(itemId, catId);
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader eyebrow="Salário" title="Distribuição de salário CLT" description="Planeje como distribuir o seu salário líquido." />

      {loading && (
        <p className="text-xs text-slate-400 dark:text-slate-500">Carregando…</p>
      )}

      {/* Recebimentos */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Recebimentos</h2>
          <Button variant="ghost" size="sm" onClick={handleAddReceipt} className="h-8 gap-1.5 px-2 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Adicionar recebimento
          </Button>
        </div>

        {receipts.length === 0 ? (
          <p className="py-2 text-xs text-slate-400 dark:text-slate-600">
            Nenhum recebimento ainda. Adicione o seu salário (ou salário e adiantamento).
          </p>
        ) : (
          <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
            {receipts.map((r) => (
              <div key={r.id} className="flex items-center gap-2 py-1.5">
                <div className="min-w-0 flex-1">
                  <EditableTextCell value={r.name} onChange={(v) => saveReceipt(r.id, { name: v })} />
                </div>
                <div className="w-36 shrink-0">
                  <EditableMoneyCell value={r.value} onChange={(v) => saveReceipt(r.id, { value: v })} />
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteReceipt(r.id, r.name)}
                  className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:text-red-400"
                  title="Excluir recebimento"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-900">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Total recebido
          </span>
          <span className="text-base font-bold text-slate-900 dark:text-slate-50">
            {formatCurrencyBRL(salary)}
          </span>
        </div>

        {/* Resumo por recebimento */}
        {multiReceipts && (
          <div className="mt-4 grid gap-2">
            {receipts.map((r) => {
              const allocated = byReceipt.get(r.id) ?? 0;
              const left = r.value - allocated;
              const short = left < -0.005;
              return (
                <div
                  key={r.id}
                  className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border px-4 py-2.5 text-sm ${
                    short
                      ? "border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/30"
                      : "border-slate-100 dark:border-slate-800"
                  }`}
                >
                  <span className="font-medium text-slate-700 dark:text-slate-200">{r.name}</span>
                  <span className="text-xs text-slate-500">
                    Alocado {formatCurrencyBRL(allocated)} de {formatCurrencyBRL(r.value)}
                  </span>
                  <span className={`font-semibold ${short ? "text-red-600 dark:text-red-400" : "text-slate-700 dark:text-slate-300"}`}>
                    {short ? `Faltam ${formatCurrencyBRL(-left)}` : `Sobra ${formatCurrencyBRL(left)}`}
                  </span>
                </div>
              );
            })}
            {unassigned > 0.005 && (
              <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-slate-200 px-4 py-2.5 text-sm dark:border-slate-700">
                <span className="font-medium text-slate-500">Sem definir</span>
                <span className="text-xs text-slate-500">Itens sem recebimento escolhido</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">{formatCurrencyBRL(unassigned)}</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Categories */}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {categories.map((cat) => {
        const catTotal = cat.items.reduce((s, i) => s + i.value, 0);

        return (
          <section
            key={cat.id}
            className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
          >
            {/* Category header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-slate-800">
              <h2 className="text-sm font-semibold">{cat.name}</h2>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setAddItemTarget({ id: cat.id, name: cat.name })}
                  className="h-8 gap-1.5 px-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Adicionar item
                </Button>

                <button
                  type="button"
                  onClick={() => setDeleteTarget({ id: cat.id, name: cat.name })}
                  className="ml-1 rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:text-red-400"
                  title="Excluir categoria"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>

            {/* Items */}
            <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
              {cat.items.length === 0 ? (
                <p className="px-5 py-4 text-xs text-slate-400 dark:text-slate-600">
                  Nenhum item ainda.
                </p>
              ) : (
                cat.items.map((item) => (
                  <div key={item.id} className="px-5 py-2">
                  <div className="flex items-center gap-2">
                    {/* Description */}
                    <div className="min-w-0 flex-1">
                      <EditableTextCell
                        value={item.description}
                        onChange={(v) => saveItemDescription(item.id, v, cat.id)}
                      />
                    </div>

                    {/* Value */}
                    <div className="w-36 shrink-0">
                      <EditableMoneyCell
                        value={item.value}
                        onChange={(v) => saveItemValue(item.id, v, cat.id)}
                      />
                    </div>

                    {/* Delete */}
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id, cat.id, item.description)}
                      className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:text-red-400"
                      title="Excluir item"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>

                  {/* Pago com (só quando há mais de um recebimento) */}
                  {multiReceipts && (
                    <div className="px-2 pt-1">
                      <select
                        value={receipts.some((r) => r.id === item.receiptId) ? (item.receiptId ?? "") : ""}
                        onChange={(e) => setItemReceipt(item.id, cat.id, e.target.value || null)}
                        aria-label="Pago com"
                        className="h-8 w-full cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs text-slate-600 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <option value="">Sem definir</option>
                        {receipts.map((r) => (
                          <option key={r.id} value={r.id}>Pago com {r.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  </div>
                ))
              )}
            </div>

            {/* Subtotal + percentual */}
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-2.5 dark:border-slate-800">
              <span className="text-sm text-slate-400">Subtotal</span>
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-400">{pct(catTotal)}</span>
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {formatCurrencyBRL(catTotal)}
                </span>
              </div>
            </div>
          </section>
        );
      })}
      </div>

      {/* Add allocation button */}
      <Button
        variant="secondary"
        className="w-full gap-2"
        onClick={() => setAddCategoryOpen(true)}
      >
        <Plus className="h-4 w-4" aria-hidden />
        Adicionar alocação
      </Button>

      {/* Gasto livre */}
      <section className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-5 dark:border-slate-700 dark:bg-slate-950">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Gasto livre</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-500">
              Total recebido após todas as alocações
            </p>
          </div>
          <div className="text-right">
            <p className="text-base font-bold text-slate-900 dark:text-slate-50">
              {formatCurrencyBRL(gastoLivre)}
            </p>
            <p className="text-xs text-slate-400">{pct(gastoLivre)}</p>
          </div>
        </div>

        {salary > 0 && (
          <div className="mt-4 space-y-1">
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Alocado: {formatCurrencyBRL(totalAllocated)}</span>
              <span>{pct(totalAllocated)} do total</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-slate-900 transition-all dark:bg-slate-100"
                style={{ width: `${Math.min(100, (totalAllocated / salary) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Modals */}
      {addCategoryOpen && (
        <AddCategoryModal
          onClose={() => setAddCategoryOpen(false)}
          onSave={handleAddCategory}
        />
      )}

      {addItemTarget && (
        <AddItemModal
          categoryName={addItemTarget.name}
          onClose={() => setAddItemTarget(null)}
          onSave={handleAddItem}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          categoryName={deleteTarget.name}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDeleteCategory}
        />
      )}
    </div>
  );
}
