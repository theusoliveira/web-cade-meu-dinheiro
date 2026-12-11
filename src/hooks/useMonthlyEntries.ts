"use client";

import * as React from "react";
import type { FinanceEntry } from "@/lib/finance";
import { buildEntriesWithVirtuals } from "@/lib/finance";
import { useBusy } from "@/components/features/BusyProvider";
import {
  createFixedEntryTemplate,
  deleteFixedEntry,
  deleteMonthlyEntry,
  fetchMonthData,
  updateFixedEntryReminder,
  upsertMonthlyEntry,
  type MonthData,
  type MonthlyEntriesScope,
} from "@/actions/entries";

// Cache em memória (só nesta aba, some ao recarregar/sair): ao voltar para um
// mês já aberto, a tela aparece na hora e é atualizada em segundo plano.
const monthCache = new Map<string, MonthData>();
const MAX_CACHED_MONTHS = 24;
const EMPTY_MONTH: MonthData = { entries: [], fixedEntries: [], openingBalance: 0 };

function remember(key: string, data: MonthData) {
  monthCache.delete(key);
  monthCache.set(key, data);
  if (monthCache.size > MAX_CACHED_MONTHS) {
    const oldest = monthCache.keys().next().value;
    if (oldest !== undefined) monthCache.delete(oldest);
  }
}

export function useMonthlyEntries(
  month: string,
  enabled: boolean,
  scope: MonthlyEntriesScope = "personal",
) {
  const [loaded, setLoaded] = React.useState<{ key: string; data: MonthData } | null>(null);
  const { run } = useBusy();
  const cacheKey = `${scope}:${month}`;

  // Mês exibido: o carregado agora ou, se já visitado, o do cache (aparece na hora).
  const current = (loaded?.key === cacheKey ? loaded.data : monthCache.get(cacheKey)) ?? EMPTY_MONTH;
  const { entries, fixedEntries, openingBalance } = current;

  const apply = React.useCallback((key: string, data: MonthData) => {
    setLoaded({ key, data });
  }, []);

  // Busca o mês e atualiza estado + cache. `silent` não exibe o indicador de carregamento.
  const load = React.useCallback(
    async (silent: boolean) => {
      const task = async () => {
        try {
          const data = await fetchMonthData(month, scope);
          remember(cacheKey, data);
          apply(cacheKey, data);
        } catch (error) {
          console.error(error);
        }
      };
      if (silent) await task();
      else await run(task);
    },
    [apply, cacheKey, month, run, scope],
  );

  const reloadMonth = React.useCallback(async () => {
    if (!enabled) return;
    await load(false);
  }, [enabled, load]);

  React.useEffect(() => {
    if (!enabled) return;
    // Já visitado: a tela usa o cache e atualiza em segundo plano, sem indicador.
    void load(monthCache.has(cacheKey));
  }, [enabled, cacheKey, load]);

  const upsertEntry = React.useCallback(
    async (entry: FinanceEntry) => {
      await run(async () => {
        try {
          if (entry.isFixedTemplate) await createFixedEntryTemplate(entry, scope);
          else {
            await upsertMonthlyEntry(entry, scope);
            // O lembrete pertence ao lançamento fixo e vale para todos os meses.
            if (entry.fixedEntryId) await updateFixedEntryReminder(entry.fixedEntryId, entry.reminderDays ?? null, scope);
          }
          const data = await fetchMonthData(month, scope);
          remember(cacheKey, data);
          apply(cacheKey, data);
        } catch (error) {
          console.error(error);
          alert("Erro ao salvar. Veja o console.");
        }
      });
    },
    [apply, cacheKey, month, run, scope],
  );

  const deleteEntry = React.useCallback(
    async (entry: FinanceEntry) => {
      await run(async () => {
        try {
          if (entry.isVirtualFixed && entry.fixedEntryId) await deleteFixedEntry(entry.fixedEntryId, scope);
          else await deleteMonthlyEntry(entry.id, scope);
          const data = await fetchMonthData(month, scope);
          remember(cacheKey, data);
          apply(cacheKey, data);
        } catch (error) {
          console.error(error);
          alert("Erro ao excluir. Veja o console.");
        }
      });
    },
    [apply, cacheKey, month, run, scope],
  );

  const visibleEntries = React.useMemo(
    () =>
      buildEntriesWithVirtuals({
        month,
        entries,
        fixedEntries,
        openingBalance,
      }),
    [entries, fixedEntries, month, openingBalance],
  );

  return {
    entries,
    fixedEntries,
    openingBalance,
    visibleEntries,
    reloadMonth,
    upsertEntry,
    deleteEntry,
  };
}
