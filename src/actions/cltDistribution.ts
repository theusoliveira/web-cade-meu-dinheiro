"use server";

import { getDb } from "@/lib/db/client";
import { newId } from "@/lib/finance/id";
import { vId, vMoney, vText, vYm } from "@/lib/server/guard";
import { requirePro } from "@/lib/server/plan";

// ─── Types ───────────────────────────────────────────────────────────────────

export type CltDistributionItem = {
  id: string;
  categoryId: string;
  description: string;
  value: number;
  sortOrder: number;
  /** Recebimento que paga este item (null = sem definir) */
  receiptId: string | null;
};

export type CltDistributionCategory = {
  id: string;
  month: string;
  name: string;
  sortOrder: number;
  items: CltDistributionItem[];
};

export type CltReceipt = {
  id: string;
  name: string;
  value: number;
  sortOrder: number;
};

const getUserId = requirePro;

// ─── Fetch ───────────────────────────────────────────────────────────────────

export async function fetchCltReceipts(): Promise<CltReceipt[]> {
  const userId = await getUserId();
  const rows = await getDb()(
    `SELECT id, name, value::float8, sort_order
     FROM public.clt_receipts
     WHERE user_id = $1
     ORDER BY sort_order ASC, created_at ASC`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    value: Number(r.value),
    sortOrder: Number(r.sort_order),
  }));
}

/** Recebimentos e categorias numa única chamada (Server Actions do cliente rodam em fila). */
export async function fetchCltData(month: string): Promise<{ receipts: CltReceipt[]; categories: CltDistributionCategory[] }> {
  const [receipts, categories] = await Promise.all([fetchCltReceipts(), fetchCltDistributionCategories(month)]);
  return { receipts, categories };
}

export async function fetchCltDistributionCategories(month: string): Promise<CltDistributionCategory[]> {
  month = vYm(month);
  const sql = getDb();
  const userId = await getUserId();

  const rows = await sql(
    `SELECT
       c.id AS cat_id, c.month, c.name, c.sort_order AS cat_sort_order,
       i.id AS item_id, i.category_id, i.description, i.value::float8, i.sort_order AS item_sort_order, i.receipt_id
     FROM public.clt_distribution_categories c
     LEFT JOIN public.clt_distribution_items i ON i.category_id = c.id
     WHERE c.user_id = $1 AND c.month = $2
     ORDER BY c.sort_order ASC, i.sort_order ASC`,
    [userId, month],
  );

  if (!rows || rows.length === 0) return [];

  const catMap = new Map<string, CltDistributionCategory>();
  for (const row of rows) {
    const catId = row.cat_id as string;
    if (!catMap.has(catId)) {
      catMap.set(catId, {
        id: catId,
        month: row.month as string,
        name: row.name as string,
        sortOrder: row.cat_sort_order as number,
        items: [],
      });
    }
    if (row.item_id) {
      catMap.get(catId)!.items.push({
        id: row.item_id as string,
        categoryId: catId,
        description: row.description as string,
        value: Number(row.value),
        sortOrder: row.item_sort_order as number,
        receiptId: (row.receipt_id as string | null) ?? null,
      });
    }
  }

  return Array.from(catMap.values());
}

// ─── Recebimentos ─────────────────────────────────────────────────────────────

export async function addCltReceipt(name: string, value: number): Promise<CltReceipt> {
  name = vText(name, "nome", { max: 80, required: true });
  value = vMoney(value, "valor");
  const sql = getDb();
  const userId = await getUserId();
  const id = newId();
  const maxRow = await sql(
    `SELECT COALESCE(MAX(sort_order), -1) AS mo FROM public.clt_receipts WHERE user_id = $1`,
    [userId],
  );
  const sortOrder = (Number(maxRow[0]?.mo ?? -1)) + 1;
  await sql(
    `INSERT INTO public.clt_receipts (id, user_id, name, value, sort_order) VALUES ($1, $2, $3, $4, $5)`,
    [id, userId, name, value, sortOrder],
  );
  return { id, name, value, sortOrder };
}

export async function updateCltReceipt(id: string, name: string, value: number): Promise<void> {
  id = vId(id);
  name = vText(name, "nome", { max: 80, required: true });
  value = vMoney(value, "valor");
  const userId = await getUserId();
  await getDb()(
    `UPDATE public.clt_receipts SET name = $1, value = $2 WHERE id = $3 AND user_id = $4`,
    [name, value, id, userId],
  );
}

/** Os itens ligados a ele voltam para "sem definir" (ON DELETE SET NULL). */
export async function deleteCltReceipt(id: string): Promise<void> {
  id = vId(id);
  const userId = await getUserId();
  await getDb()(`DELETE FROM public.clt_receipts WHERE id = $1 AND user_id = $2`, [id, userId]);
}

/** Define com qual recebimento o item é pago (null = sem definir). */
export async function setCltItemReceipt(itemId: string, receiptId: string | null): Promise<void> {
  itemId = vId(itemId);
  const rid = receiptId == null ? null : vId(receiptId, "recebimento");
  const userId = await getUserId();
  await getDb()(
    `UPDATE public.clt_distribution_items i
     SET receipt_id = $1
     FROM public.clt_distribution_categories c
     WHERE i.id = $2 AND i.category_id = c.id AND c.user_id = $3
       AND ($1::text IS NULL OR EXISTS (
         SELECT 1 FROM public.clt_receipts r WHERE r.id = $1::text AND r.user_id = $3
       ))`,
    [rid, itemId, userId],
  );
}

// ─── Category CRUD ────────────────────────────────────────────────────────────

export async function addCltCategory(month: string, name: string): Promise<CltDistributionCategory> {
  month = vYm(month);
  name = vText(name, "nome", { max: 80, required: true });
  const sql = getDb();
  const userId = await getUserId();
  const id = newId();

  const maxRow = await sql(
    `SELECT COALESCE(MAX(sort_order), -1) AS mo FROM public.clt_distribution_categories WHERE user_id = $1 AND month = $2`,
    [userId, month],
  );
  const sortOrder = (maxRow[0]?.mo as number ?? -1) + 1;

  await sql(
    `INSERT INTO public.clt_distribution_categories (id, user_id, month, name, sort_order) VALUES ($1, $2, $3, $4, $5)`,
    [id, userId, month, name, sortOrder],
  );
  return { id, month, name, sortOrder, items: [] };
}

export async function renameCltCategory(catId: string, name: string): Promise<void> {
  catId = vId(catId);
  name = vText(name, "nome", { max: 80, required: true });
  const sql = getDb();
  const userId = await getUserId();
  await sql(
    `UPDATE public.clt_distribution_categories SET name = $1 WHERE id = $2 AND user_id = $3`,
    [name, catId, userId],
  );
}

export async function deleteCltCategory(catId: string): Promise<void> {
  catId = vId(catId);
  const sql = getDb();
  const userId = await getUserId();
  // Items cascade via FK
  await sql(`DELETE FROM public.clt_distribution_categories WHERE id = $1 AND user_id = $2`, [catId, userId]);
}

// ─── Item CRUD ────────────────────────────────────────────────────────────────

export async function addCltItem(categoryId: string, description: string, value: number): Promise<CltDistributionItem> {
  categoryId = vId(categoryId);
  description = vText(description, "descrição", { max: 200 });
  value = vMoney(value);
  const sql = getDb();
  const userId = await getUserId();

  const owned = await sql(
    `SELECT 1 FROM public.clt_distribution_categories WHERE id = $1 AND user_id = $2 LIMIT 1`,
    [categoryId, userId],
  );
  if (owned.length === 0) throw new Error("Categoria não encontrada.");

  const id = newId();
  const maxRow = await sql(
    `SELECT COALESCE(MAX(sort_order), -1) AS mo FROM public.clt_distribution_items WHERE category_id = $1`,
    [categoryId],
  );
  const sortOrder = (maxRow[0]?.mo as number ?? -1) + 1;

  await sql(
    `INSERT INTO public.clt_distribution_items (id, category_id, description, value, sort_order) VALUES ($1, $2, $3, $4, $5)`,
    [id, categoryId, description, value, sortOrder],
  );
  return { id, categoryId, description, value, sortOrder, receiptId: null };
}

export async function updateCltItem(itemId: string, description: string, value: number): Promise<void> {
  itemId = vId(itemId);
  description = vText(description, "descrição", { max: 200 });
  value = vMoney(value);
  const sql = getDb();
  const userId = await getUserId();
  await sql(
    `UPDATE public.clt_distribution_items i
     SET description = $1, value = $2
     FROM public.clt_distribution_categories c
     WHERE i.id = $3 AND i.category_id = c.id AND c.user_id = $4`,
    [description, value, itemId, userId],
  );
}

export async function deleteCltItem(itemId: string): Promise<void> {
  itemId = vId(itemId);
  const sql = getDb();
  const userId = await getUserId();
  await sql(
    `DELETE FROM public.clt_distribution_items i
     USING public.clt_distribution_categories c
     WHERE i.id = $1 AND i.category_id = c.id AND c.user_id = $2`,
    [itemId, userId],
  );
}
