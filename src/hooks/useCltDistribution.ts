"use client";

import * as React from "react";
import { useBusy } from "@/components/features/BusyProvider";
import {
  fetchCltData,
  addCltReceipt,
  updateCltReceipt,
  deleteCltReceipt,
  setCltItemReceipt,
  addCltCategory,
  renameCltCategory,
  deleteCltCategory,
  addCltItem,
  updateCltItem,
  deleteCltItem,
  type CltDistributionCategory,
  type CltReceipt,
} from "@/actions/cltDistribution";

const FIXED_MONTH = "global";

export function useCltDistribution() {
  const { run } = useBusy();

  const [receipts, setReceipts] = React.useState<CltReceipt[]>([]);
  const [categories, setCategories] = React.useState<CltDistributionCategory[]>([]);
  const [loading, setLoading] = React.useState(false);

  // O salário total é a soma dos recebimentos.
  const salary = React.useMemo(() => receipts.reduce((sum, r) => sum + r.value, 0), [receipts]);

  const reload = React.useCallback(async () => {
    await run(async () => {
      setLoading(true);
      try {
        const data = await fetchCltData(FIXED_MONTH);
        setReceipts(data.receipts);
        setCategories(data.categories);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    });
  }, [run]);

  React.useEffect(() => { reload(); }, [reload]);

  const addReceipt = React.useCallback(
    async (name: string, value: number) => {
      try {
        const created = await addCltReceipt(name, value);
        setReceipts((prev) => [...prev, created]);
      } catch (err) {
        console.error(err);
        alert("Erro ao adicionar recebimento.");
      }
    },
    [],
  );

  const saveReceipt = React.useCallback(
    async (id: string, patch: { name?: string; value?: number }) => {
      const current = receipts.find((r) => r.id === id);
      if (!current) return;
      const next = { ...current, ...patch };
      setReceipts((prev) => prev.map((r) => (r.id === id ? next : r)));
      try {
        await updateCltReceipt(id, next.name, next.value);
      } catch (err) {
        console.error(err);
        reload();
      }
    },
    [receipts, reload],
  );

  const removeReceipt = React.useCallback(
    async (id: string) => {
      setReceipts((prev) => prev.filter((r) => r.id !== id));
      // Os itens ligados a ele voltam para "sem definir".
      setCategories((prev) =>
        prev.map((cat) => ({
          ...cat,
          items: cat.items.map((it) => (it.receiptId === id ? { ...it, receiptId: null } : it)),
        })),
      );
      try {
        await deleteCltReceipt(id);
      } catch (err) {
        console.error(err);
        reload();
      }
    },
    [reload],
  );

  const setItemReceipt = React.useCallback(
    async (itemId: string, categoryId: string, receiptId: string | null) => {
      setCategories((prev) =>
        prev.map((cat) =>
          cat.id !== categoryId
            ? cat
            : { ...cat, items: cat.items.map((it) => (it.id === itemId ? { ...it, receiptId } : it)) },
        ),
      );
      try {
        await setCltItemReceipt(itemId, receiptId);
      } catch (err) {
        console.error(err);
        reload();
      }
    },
    [reload],
  );

  const saveItemValue = React.useCallback(
    async (itemId: string, value: number, categoryId: string) => {
      setCategories((prev) =>
        prev.map((cat) =>
          cat.id !== categoryId
            ? cat
            : { ...cat, items: cat.items.map((it) => (it.id === itemId ? { ...it, value } : it)) },
        ),
      );
      try {
        const cat = categories.find((c) => c.id === categoryId);
        const item = cat?.items.find((i) => i.id === itemId);
        if (item) await updateCltItem(itemId, item.description, value);
      } catch (err) {
        console.error(err);
        reload();
      }
    },
    [categories, reload],
  );

  const saveItemDescription = React.useCallback(
    async (itemId: string, description: string, categoryId: string) => {
      setCategories((prev) =>
        prev.map((cat) =>
          cat.id !== categoryId
            ? cat
            : { ...cat, items: cat.items.map((it) => (it.id === itemId ? { ...it, description } : it)) },
        ),
      );
      try {
        const cat = categories.find((c) => c.id === categoryId);
        const item = cat?.items.find((i) => i.id === itemId);
        if (item) await updateCltItem(itemId, description, item.value);
      } catch (err) {
        console.error(err);
        reload();
      }
    },
    [categories, reload],
  );

  const addCategory = React.useCallback(
    async (name: string, firstItemDescription: string, firstItemValue: number) => {
      await run(async () => {
        try {
          const newCat = await addCltCategory(FIXED_MONTH, name);
          const newItem = await addCltItem(newCat.id, firstItemDescription, firstItemValue);
          setCategories((prev) => [...prev, { ...newCat, items: [newItem] }]);
        } catch (err) {
          console.error(err);
          alert("Erro ao adicionar categoria.");
        }
      });
    },
    [run],
  );

  const addItemToCategory = React.useCallback(
    async (categoryId: string, description: string, value: number) => {
      await run(async () => {
        try {
          const newItem = await addCltItem(categoryId, description, value);
          setCategories((prev) =>
            prev.map((c) =>
              c.id !== categoryId ? c : { ...c, items: [...c.items, newItem] },
            ),
          );
        } catch (err) {
          console.error(err);
          alert("Erro ao adicionar item.");
        }
      });
    },
    [run],
  );

  const removeItem = React.useCallback(
    async (itemId: string, categoryId: string) => {
      setCategories((prev) =>
        prev.map((cat) =>
          cat.id !== categoryId
            ? cat
            : { ...cat, items: cat.items.filter((it) => it.id !== itemId) },
        ),
      );
      try {
        await deleteCltItem(itemId);
      } catch (err) {
        console.error(err);
        reload();
      }
    },
    [reload],
  );

  const removeCategory = React.useCallback(
    async (categoryId: string) => {
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      try {
        await deleteCltCategory(categoryId);
      } catch (err) {
        console.error(err);
        reload();
      }
    },
    [reload],
  );

  return {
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
    reload,
  };
}
