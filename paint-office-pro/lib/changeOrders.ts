import AsyncStorage from "@react-native-async-storage/async-storage";

export const CHANGE_ORDERS_KEY = "@app_change_orders";

export type ChangeOrderStatus =
  | "draft"
  | "pending"
  | "approved"
  | "accepted"
  | "rejected"
  | "void";

export type ChangeOrder = {
  id: string;
  company_id?: string;
  change_order_number?: string;
  work_order_id: string;
  customer_id?: string;
  title: string;
  description?: string;
  status: ChangeOrderStatus | string;
  total: number;
  approved?: boolean;
  created_at: string;
  updated_at: string;
};

function safeMoneyNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.-]/g, "");
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function normalizeStatus(
  status?: string,
  approved?: boolean
): ChangeOrderStatus {
  const value = String(status || "").toLowerCase();

  if (approved === true) return "approved";
  if (value === "approved") return "approved";
  if (value === "accepted") return "accepted";
  if (value === "rejected") return "rejected";
  if (value === "void") return "void";
  if (value === "pending") return "pending";
  return "draft";
}

function normalizeChangeOrder(input: any): ChangeOrder {
  const now = new Date().toISOString();

  return {
    id: String(input?.id || ""),
    company_id: input?.company_id || "",
    change_order_number: input?.change_order_number || "",
    work_order_id:
      input?.work_order_id ||
      input?.workOrderId ||
      input?.workorder_id ||
      input?.workorderId ||
      "",
    customer_id: input?.customer_id || "",
    title: String(input?.title || "").trim(),
    description: String(input?.description || "").trim(),
    status: normalizeStatus(input?.status, input?.approved),
    total: safeMoneyNumber(input?.total ?? input?.amount ?? 0),
    approved:
      input?.approved === true ||
      String(input?.status || "").toLowerCase() === "approved" ||
      String(input?.status || "").toLowerCase() === "accepted",
    created_at: input?.created_at || now,
    updated_at: input?.updated_at || now,
  };
}

function makeId() {
  return `co_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getNextChangeOrderNumber(existing: ChangeOrder[]): string {
  let max = 0;

  for (const item of existing) {
    const raw = String(item.change_order_number || "");
    const match = raw.match(/(\d+)$/);
    if (!match) continue;

    const value = Number(match[1]);
    if (Number.isFinite(value) && value > max) {
      max = value;
    }
  }

  const next = max + 1;
  return `CO-${String(next).padStart(4, "0")}`;
}

export async function loadChangeOrders(): Promise<ChangeOrder[]> {
  try {
    const raw = await AsyncStorage.getItem(CHANGE_ORDERS_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.map(normalizeChangeOrder);
  } catch {
    return [];
  }
}

export async function saveChangeOrders(
  changeOrders: ChangeOrder[]
): Promise<void> {
  await AsyncStorage.setItem(CHANGE_ORDERS_KEY, JSON.stringify(changeOrders));
}

export async function getChangeOrdersByWorkOrder(
  workOrderId: string
): Promise<ChangeOrder[]> {
  const all = await loadChangeOrders();

  return all
    .filter((item) => item.work_order_id === workOrderId)
    .sort((a, b) => {
      const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
      const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
      return bTime - aTime;
    });
}

export async function getApprovedChangeOrderTotal(
  workOrderId: string
): Promise<number> {
  const changeOrders = await getChangeOrdersByWorkOrder(workOrderId);

  const total = changeOrders.reduce((sum, item) => {
    const status = String(item?.status ?? "").toLowerCase();
    const approved =
      item?.approved === true ||
      status === "approved" ||
      status === "accepted";

    if (!approved) return sum;

    return sum + safeMoneyNumber(item?.total ?? 0);
  }, 0);

  return Math.round((total + Number.EPSILON) * 100) / 100;
}

export async function getChangeOrderById(
  id: string
): Promise<ChangeOrder | null> {
  const all = await loadChangeOrders();
  const found = all.find((item) => item.id === id);
  return found || null;
}

export async function createChangeOrder(
  input: Partial<ChangeOrder>
): Promise<ChangeOrder> {
  const all = await loadChangeOrders();
  const now = new Date().toISOString();

  const newChangeOrder: ChangeOrder = normalizeChangeOrder({
    id: input.id || makeId(),
    company_id: input.company_id || "",
    change_order_number:
      input.change_order_number || getNextChangeOrderNumber(all),
    work_order_id: input.work_order_id || "",
    customer_id: input.customer_id || "",
    title: input.title || "",
    description: input.description || "",
    status: input.status || "draft",
    total: input.total ?? 0,
    approved: input.approved,
    created_at: now,
    updated_at: now,
  });

  const next = [newChangeOrder, ...all];
  await saveChangeOrders(next);
  return newChangeOrder;
}

export async function updateChangeOrder(
  id: string,
  updates: Partial<ChangeOrder>
): Promise<ChangeOrder | null> {
  const all = await loadChangeOrders();
  const index = all.findIndex((item) => item.id === id);

  if (index === -1) return null;

  const current = all[index];
  const updatedRaw = {
    ...current,
    ...updates,
    id: current.id,
    updated_at: new Date().toISOString(),
  };

  const updated = normalizeChangeOrder(updatedRaw);
  all[index] = updated;

  await saveChangeOrders(all);
  return updated;
}

export async function deleteChangeOrder(id: string): Promise<boolean> {
  const all = await loadChangeOrders();
  const next = all.filter((item) => item.id !== id);

  if (next.length === all.length) return false;

  await saveChangeOrders(next);
  return true;
}