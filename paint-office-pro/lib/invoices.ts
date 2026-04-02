import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApprovedChangeOrderTotal, getChangeOrdersByWorkOrder } from "@/lib/changeOrders";
import { getWorkOrderById } from "@/lib/workOrders";
import { getTotalPaidForInvoice } from "@/lib/payments";

export const INVOICES_KEY = "@app_invoices";

export type InvoiceStatus = "draft" | "sent" | "partial" | "paid";

export type PaymentRecord = {
  id: string;
  amount: number;
  method?: string;
  note?: string;
  paid_at: string;
};

export type InvoiceLineItem = {
  id: string;
  type: "base" | "change_order";
  title: string;
  description?: string;
  amount: number;
  source_id?: string;
};

export type Invoice = {
  id: string;
  company_id?: string;
  invoice_number: string;
  customer_id?: string;
  customer_name?: string;
  work_order_id?: string;
  title: string;
  description?: string;
  status: InvoiceStatus;
  subtotal: number;
  approved_change_orders_total: number;
  total: number;
  amount_paid: number;
  balance_due: number;
  payments: PaymentRecord[];
  line_items: InvoiceLineItem[];
  sent_at?: string;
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

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function makeId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getNextInvoiceNumber(existing: Invoice[]): string {
  let max = 0;

  for (const item of existing) {
    const raw = String(item.invoice_number || "");
    const match = raw.match(/(\d+)$/);
    if (!match) continue;

    const value = Number(match[1]);
    if (Number.isFinite(value) && value > max) {
      max = value;
    }
  }

  return `INV-${String(max + 1).padStart(4, "0")}`;
}

function normalizeStatus(
  status?: string,
  balanceDue?: number,
  amountPaid?: number
): InvoiceStatus {
  const s = String(status || "").toLowerCase();
  const balance = safeMoneyNumber(balanceDue);
  const paid = safeMoneyNumber(amountPaid);

  if (balance <= 0 && paid > 0) return "paid";
  if (paid > 0 && balance > 0) return "partial";
  if (s === "paid") return "paid";
  if (s === "partial") return "partial";
  if (s === "sent") return "sent";
  return "draft";
}

function normalizeLineItem(input: any): InvoiceLineItem {
  return {
    id: String(input?.id || makeId("line")),
    type: input?.type === "change_order" ? "change_order" : "base",
    title: String(input?.title || "Line Item").trim(),
    description: String(input?.description || "").trim(),
    amount: roundMoney(safeMoneyNumber(input?.amount ?? 0)),
    source_id: input?.source_id ? String(input.source_id) : "",
  };
}

function normalizeInvoice(input: any): Invoice {
  const subtotal = roundMoney(safeMoneyNumber(input?.subtotal ?? 0));
  const approvedChangeOrdersTotal = roundMoney(
    safeMoneyNumber(input?.approved_change_orders_total ?? 0)
  );
  const total = roundMoney(
    safeMoneyNumber(input?.total ?? subtotal + approvedChangeOrdersTotal)
  );
  const amountPaid = roundMoney(safeMoneyNumber(input?.amount_paid ?? 0));
  const balanceDue = roundMoney(
    safeMoneyNumber(input?.balance_due ?? total - amountPaid)
  );

  const payments: PaymentRecord[] = Array.isArray(input?.payments)
    ? input.payments.map((p: any) => ({
        id: String(p?.id || makeId("pay")),
        amount: roundMoney(safeMoneyNumber(p?.amount ?? 0)),
        method: p?.method || "",
        note: p?.note || "",
        paid_at: p?.paid_at || new Date().toISOString(),
      }))
    : [];

  const lineItems: InvoiceLineItem[] = Array.isArray(input?.line_items)
    ? input.line_items.map(normalizeLineItem)
    : [];

  return {
    id: String(input?.id || ""),
    company_id: input?.company_id || "",
    invoice_number: String(input?.invoice_number || ""),
    customer_id: input?.customer_id || "",
    customer_name: input?.customer_name || "",
    work_order_id: input?.work_order_id || "",
    title: String(input?.title || "").trim(),
    description: String(input?.description || "").trim(),
    status: normalizeStatus(input?.status, balanceDue, amountPaid),
    subtotal,
    approved_change_orders_total: approvedChangeOrdersTotal,
    total,
    amount_paid: amountPaid,
    balance_due: balanceDue,
    payments,
    line_items: lineItems,
    sent_at: input?.sent_at || "",
    created_at: input?.created_at || new Date().toISOString(),
    updated_at: input?.updated_at || new Date().toISOString(),
  };
}

async function loadInvoicesRaw(): Promise<Invoice[]> {
  try {
    const raw = await AsyncStorage.getItem(INVOICES_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.map(normalizeInvoice);
  } catch {
    return [];
  }
}

function sortInvoicesNewestFirst(invoices: Invoice[]): Invoice[] {
  return [...invoices].sort((a, b) => {
    const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
    const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
    return bTime - aTime;
  });
}

export async function saveInvoices(invoices: Invoice[]): Promise<void> {
  await AsyncStorage.setItem(INVOICES_KEY, JSON.stringify(invoices));
}

async function buildInvoiceLineItemsFromWorkOrder(
  workOrderId?: string
): Promise<InvoiceLineItem[]> {
  if (!workOrderId) return [];

  const workOrder = await getWorkOrderById(workOrderId as any);
  const changeOrders = await getChangeOrdersByWorkOrder(workOrderId);

  const items: InvoiceLineItem[] = [];

  if (workOrder) {
    items.push(
      normalizeLineItem({
        id: `base_${workOrder.id}`,
        type: "base",
        title:
          workOrder.description?.trim() ||
          workOrder.selectedPackage?.trim() ||
          "Work Order",
        description: workOrder.notes || "",
        amount: safeMoneyNumber(workOrder.total ?? 0),
        source_id: workOrder.id,
      })
    );
  }

  for (const changeOrder of changeOrders || []) {
    const status = String(changeOrder?.status || "").toLowerCase();
    const approved =
      status === "approved" ||
      status === "accepted" ||
      changeOrder?.approved === true;

    if (!approved) continue;

    items.push(
      normalizeLineItem({
        id: `co_${changeOrder.id}`,
        type: "change_order",
        title: changeOrder.title || "Approved Change Order",
        description: changeOrder.description || "",
        amount: safeMoneyNumber(changeOrder.total ?? changeOrder.amount ?? 0),
        source_id: changeOrder.id,
      })
    );
  }

  return items;
}

export async function buildInvoiceTotalsFromWorkOrder(workOrderId?: string): Promise<{
  subtotal: number;
  approved_change_orders_total: number;
  total: number;
  line_items: InvoiceLineItem[];
}> {
  if (!workOrderId) {
    return {
      subtotal: 0,
      approved_change_orders_total: 0,
      total: 0,
      line_items: [],
    };
  }

  const workOrder = await getWorkOrderById(workOrderId as any);
  const subtotal = roundMoney(safeMoneyNumber(workOrder?.total ?? 0));
  const approvedChangeOrdersTotal = roundMoney(
    await getApprovedChangeOrderTotal(workOrderId)
  );
  const total = roundMoney(subtotal + approvedChangeOrdersTotal);
  const lineItems = await buildInvoiceLineItemsFromWorkOrder(workOrderId);

  return {
    subtotal,
    approved_change_orders_total: approvedChangeOrdersTotal,
    total,
    line_items: lineItems,
  };
}

async function syncInvoiceTotals(
  invoice: Invoice,
  totalPaidExternal?: number
): Promise<{ invoice: Invoice; changed: boolean }> {
  if (!invoice.work_order_id) {
    return { invoice, changed: false };
  }

  const liveTotals = await buildInvoiceTotalsFromWorkOrder(invoice.work_order_id);
  const paid = roundMoney(
    totalPaidExternal ?? (await getTotalPaidForInvoice(invoice.id))
  );
  const balanceDue = roundMoney(liveTotals.total - paid);

  const synced = normalizeInvoice({
    ...invoice,
    subtotal: liveTotals.subtotal,
    approved_change_orders_total: liveTotals.approved_change_orders_total,
    total: liveTotals.total,
    amount_paid: paid,
    balance_due: balanceDue,
    line_items: liveTotals.line_items,
  });

  const oldLines = JSON.stringify(invoice.line_items || []);
  const newLines = JSON.stringify(synced.line_items || []);

  const changed =
    roundMoney(invoice.subtotal) !== roundMoney(synced.subtotal) ||
    roundMoney(invoice.approved_change_orders_total) !==
      roundMoney(synced.approved_change_orders_total) ||
    roundMoney(invoice.total) !== roundMoney(synced.total) ||
    roundMoney(invoice.amount_paid) !== roundMoney(synced.amount_paid) ||
    roundMoney(invoice.balance_due) !== roundMoney(synced.balance_due) ||
    invoice.status !== synced.status ||
    oldLines !== newLines;

  if (!changed) {
    return { invoice, changed: false };
  }

  return {
    invoice: {
      ...synced,
      updated_at: new Date().toISOString(),
    },
    changed: true,
  };
}

async function syncAllLinkedInvoices(invoices: Invoice[]): Promise<Invoice[]> {
  let changedAny = false;
  const next: Invoice[] = [];

  for (const invoice of invoices) {
    const synced = await syncInvoiceTotals(invoice);
    next.push(synced.invoice);
    if (synced.changed) changedAny = true;
  }

  if (changedAny) {
    await saveInvoices(next);
  }

  return sortInvoicesNewestFirst(next);
}

export async function loadInvoices(): Promise<Invoice[]> {
  const raw = await loadInvoicesRaw();
  return syncAllLinkedInvoices(raw);
}

export async function getInvoiceById(id: string): Promise<Invoice | null> {
  const all = await loadInvoices();
  return all.find((item) => item.id === id) || null;
}

export async function getInvoicesByCustomer(
  customerId: string
): Promise<Invoice[]> {
  const all = await loadInvoices();
  return all.filter((item) => item.customer_id === customerId);
}

export async function getInvoicesByWorkOrder(
  workOrderId: string
): Promise<Invoice[]> {
  const all = await loadInvoices();
  return all.filter((item) => item.work_order_id === workOrderId);
}

export async function createInvoice(input: Partial<Invoice>): Promise<Invoice> {
  const all = await loadInvoices();
  const now = new Date().toISOString();

  const liveTotals = await buildInvoiceTotalsFromWorkOrder(input.work_order_id);

  const amountPaid = roundMoney(safeMoneyNumber(input.amount_paid ?? 0));
  const total = roundMoney(
    input.work_order_id
      ? liveTotals.total
      : safeMoneyNumber(input.total ?? 0)
  );

  const subtotal = roundMoney(
    input.work_order_id
      ? liveTotals.subtotal
      : safeMoneyNumber(input.subtotal ?? total)
  );

  const approvedChangeOrdersTotal = roundMoney(
    input.work_order_id
      ? liveTotals.approved_change_orders_total
      : safeMoneyNumber(input.approved_change_orders_total ?? 0)
  );

  const lineItems = input.work_order_id
    ? liveTotals.line_items
    : Array.isArray(input.line_items)
    ? input.line_items.map(normalizeLineItem)
    : [];

  const newInvoice = normalizeInvoice({
    id: input.id || makeId("inv"),
    company_id: input.company_id || "",
    invoice_number: input.invoice_number || getNextInvoiceNumber(all),
    customer_id: input.customer_id || "",
    customer_name: input.customer_name || "",
    work_order_id: input.work_order_id || "",
    title: input.title || "Invoice",
    description: input.description || "",
    status: input.status || "draft",
    subtotal,
    approved_change_orders_total: approvedChangeOrdersTotal,
    total,
    amount_paid: amountPaid,
    balance_due: roundMoney(total - amountPaid),
    payments: Array.isArray(input.payments) ? input.payments : [],
    line_items: lineItems,
    sent_at: input.sent_at || "",
    created_at: now,
    updated_at: now,
  });

  const next = [newInvoice, ...all];
  await saveInvoices(next);
  return newInvoice;
}

export async function createInvoiceFromWorkOrder(workOrderInput: {
  id: string;
  company_id?: string;
  customer_id?: string;
  customerName?: string;
  notes?: string;
  title?: string;
  description?: string;
}): Promise<Invoice> {
  const existing = await getInvoicesByWorkOrder(workOrderInput.id);

  if (existing.length > 0) {
    const latest = sortInvoicesNewestFirst(existing)[0];
    const refreshed = await refreshInvoiceTotals(latest.id);
    return refreshed || latest;
  }

  const workOrder = await getWorkOrderById(workOrderInput.id);
  const totals = await buildInvoiceTotalsFromWorkOrder(workOrderInput.id);

  return createInvoice({
    company_id: workOrderInput.company_id || workOrder?.company_id || "",
    customer_id: workOrderInput.customer_id || workOrder?.customer_id || "",
    customer_name:
      workOrderInput.customerName || workOrder?.customerName || "",
    work_order_id: workOrderInput.id,
    title:
      workOrderInput.title ||
      `Invoice${workOrder?.customerName ? ` - ${workOrder.customerName}` : ""}`,
    description:
      workOrderInput.description ||
      workOrderInput.notes ||
      workOrder?.notes ||
      "",
    status: "draft",
    subtotal: totals.subtotal,
    approved_change_orders_total: totals.approved_change_orders_total,
    total: totals.total,
    amount_paid: 0,
    balance_due: totals.total,
    payments: [],
    line_items: totals.line_items,
  });
}

export async function updateInvoice(
  id: string,
  updates: Partial<Invoice>
): Promise<Invoice | null> {
  const all = await loadInvoicesRaw();
  const index = all.findIndex((item) => item.id === id);

  if (index === -1) return null;

  const current = all[index];
  const workOrderId = updates.work_order_id ?? current.work_order_id;

  const liveTotals = await buildInvoiceTotalsFromWorkOrder(workOrderId);

  const totalPaidExternal = await getTotalPaidForInvoice(id);
  const shouldUseLiveTotals = Boolean(workOrderId);

  const subtotal = roundMoney(
    shouldUseLiveTotals
      ? liveTotals.subtotal
      : safeMoneyNumber(updates.subtotal ?? current.subtotal)
  );

  const approvedChangeOrdersTotal = roundMoney(
    shouldUseLiveTotals
      ? liveTotals.approved_change_orders_total
      : safeMoneyNumber(
          updates.approved_change_orders_total ??
            current.approved_change_orders_total
        )
  );

  const total = roundMoney(
    shouldUseLiveTotals
      ? liveTotals.total
      : safeMoneyNumber(updates.total ?? current.total)
  );

  const amountPaid = roundMoney(totalPaidExternal);
  const balanceDue = roundMoney(total - amountPaid);

  const lineItems = shouldUseLiveTotals
    ? liveTotals.line_items
    : Array.isArray(updates.line_items)
    ? updates.line_items.map(normalizeLineItem)
    : current.line_items || [];

  const updated = normalizeInvoice({
    ...current,
    ...updates,
    subtotal,
    approved_change_orders_total: approvedChangeOrdersTotal,
    total,
    amount_paid: amountPaid,
    balance_due: balanceDue,
    line_items: lineItems,
    updated_at: new Date().toISOString(),
  });

  all[index] = updated;
  await saveInvoices(all);
  return updated;
}

export async function deleteInvoice(id: string): Promise<boolean> {
  const all = await loadInvoicesRaw();
  const next = all.filter((item) => item.id !== id);

  if (next.length === all.length) return false;

  await saveInvoices(next);
  return true;
}

export async function recordInvoicePayment(
  invoiceId: string,
  payment: {
    amount: number | string;
    method?: string;
    note?: string;
    paid_at?: string;
  }
): Promise<Invoice | null> {
  const invoice = await getInvoiceById(invoiceId);
  if (!invoice) return null;

  const amount = roundMoney(safeMoneyNumber(payment.amount));
  if (amount <= 0) return null;

  const nextPayments: PaymentRecord[] = [
    {
      id: makeId("pay"),
      amount,
      method: payment.method || "",
      note: payment.note || "",
      paid_at: payment.paid_at || new Date().toISOString(),
    },
    ...invoice.payments,
  ];

  return updateInvoice(invoiceId, {
    payments: nextPayments,
  });
}

export async function markInvoiceSent(invoiceId: string): Promise<Invoice | null> {
  const invoice = await getInvoiceById(invoiceId);
  if (!invoice) return null;

  const nextStatus: InvoiceStatus =
    invoice.amount_paid > 0
      ? invoice.balance_due <= 0
        ? "paid"
        : "partial"
      : "sent";

  return updateInvoice(invoiceId, {
    status: nextStatus,
    sent_at: invoice.sent_at || new Date().toISOString(),
  });
}

export async function refreshInvoiceTotals(invoiceId: string): Promise<Invoice | null> {
  const all = await loadInvoicesRaw();
  const index = all.findIndex((item) => item.id === invoiceId);

  if (index === -1) return null;

  const synced = await syncInvoiceTotals(all[index]);
  if (!synced.changed) {
    return synced.invoice;
  }

  all[index] = synced.invoice;
  await saveInvoices(all);
  return synced.invoice;
}

export async function refreshInvoicesForWorkOrder(
  workOrderId: string
): Promise<Invoice[]> {
  const all = await loadInvoicesRaw();
  let changedAny = false;

  const next = await Promise.all(
    all.map(async (invoice) => {
      if (invoice.work_order_id !== workOrderId) {
        return invoice;
      }

      const synced = await syncInvoiceTotals(invoice);
      if (synced.changed) changedAny = true;
      return synced.invoice;
    })
  );

  if (changedAny) {
    await saveInvoices(next);
  }

  return next.filter((item) => item.work_order_id === workOrderId);
}