import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCurrentCompanyId } from "@/lib/customers";

const PAYMENTS_KEY = "@app_payments";
const DEFAULT_COMPANY_ID = "default-company";

export type PaymentMethod =
  | "cash"
  | "check"
  | "card"
  | "bank-transfer"
  | "other";

export interface PaymentRecord {
  id: string;
  company_id: string;
  invoiceId: string;
  customerId?: string;
  workOrderId?: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  note?: string;
  created_at: string;
  updated_at: string;
}

function normalizeAmount(value: any): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
}

export async function loadPayments(): Promise<PaymentRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(PAYMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const companyId =
      (await getCurrentCompanyId().catch(() => DEFAULT_COMPANY_ID)) ||
      DEFAULT_COMPANY_ID;

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item) => {
      const itemCompanyId = item?.company_id || DEFAULT_COMPANY_ID;
      return itemCompanyId === companyId;
    });
  } catch (error) {
    console.error("loadPayments error:", error);
    return [];
  }
}

export const getPayments = loadPayments;
export const fetchPayments = loadPayments;

async function saveAllPayments(payments: PaymentRecord[]): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(PAYMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const companyId =
      (await getCurrentCompanyId().catch(() => DEFAULT_COMPANY_ID)) ||
      DEFAULT_COMPANY_ID;

    const otherCompanies = Array.isArray(parsed)
      ? parsed.filter((item) => {
          const itemCompanyId = item?.company_id || DEFAULT_COMPANY_ID;
          return itemCompanyId !== companyId;
        })
      : [];

    await AsyncStorage.setItem(
      PAYMENTS_KEY,
      JSON.stringify([...otherCompanies, ...payments])
    );
  } catch (error) {
    console.error("saveAllPayments error:", error);
    throw error;
  }
}

export async function savePayment(
  payment: Partial<PaymentRecord>
): Promise<PaymentRecord> {
  try {
    const current = await loadPayments();
    const companyId =
      (await getCurrentCompanyId().catch(() => DEFAULT_COMPANY_ID)) ||
      DEFAULT_COMPANY_ID;
    const now = new Date().toISOString();

    const normalized: PaymentRecord = {
      id:
        payment.id ||
        `pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      company_id: payment.company_id || companyId,
      invoiceId: String(payment.invoiceId || ""),
      customerId: payment.customerId ? String(payment.customerId) : undefined,
      workOrderId: payment.workOrderId ? String(payment.workOrderId) : undefined,
      amount: normalizeAmount(payment.amount),
      paymentDate: payment.paymentDate || now,
      method: (payment.method as PaymentMethod) || "other",
      note: payment.note || "",
      created_at: payment.created_at || now,
      updated_at: now,
    };

    const existingIndex = current.findIndex((item) => item.id === normalized.id);

    let updated: PaymentRecord[];
    if (existingIndex >= 0) {
      updated = [...current];
      updated[existingIndex] = {
        ...updated[existingIndex],
        ...normalized,
        updated_at: now,
      };
    } else {
      updated = [normalized, ...current];
    }

    await saveAllPayments(updated);
    return normalized;
  } catch (error) {
    console.error("savePayment error:", error);
    throw error;
  }
}

export const createPayment = savePayment;
export const addPayment = savePayment;

export async function deletePayment(paymentId: string): Promise<void> {
  try {
    const current = await loadPayments();
    const filtered = current.filter((item) => item.id !== paymentId);
    await saveAllPayments(filtered);
  } catch (error) {
    console.error("deletePayment error:", error);
    throw error;
  }
}

export async function getPaymentsByInvoiceId(
  invoiceId: string
): Promise<PaymentRecord[]> {
  const all = await loadPayments();
  return all
    .filter((item) => item.invoiceId === invoiceId)
    .sort((a, b) => {
      return (
        new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()
      );
    });
}

export async function getTotalPaidForInvoice(invoiceId: string): Promise<number> {
  const items = await getPaymentsByInvoiceId(invoiceId);
  return items.reduce((sum, item) => sum + normalizeAmount(item.amount), 0);
}