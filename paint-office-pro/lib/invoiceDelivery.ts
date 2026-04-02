import { Share, Linking, Platform } from "react-native";
import { loadInvoices, saveInvoices } from "@/lib/invoices";

export type InvoiceDeliveryMethod = "email" | "sms" | "share";

function toIsoNow(): string {
  return new Date().toISOString();
}

function cleanPhone(phone?: string | null): string {
  return String(phone || "").replace(/[^\d+]/g, "");
}

function encode(value?: string | null): string {
  return encodeURIComponent(String(value || ""));
}

async function updateInvoiceDelivery(
  invoiceId: string,
  method: InvoiceDeliveryMethod
): Promise<any> {
  const invoices = await loadInvoices();
  const index = invoices.findIndex((i: any) => i.id === invoiceId);

  if (index === -1) {
    throw new Error("Invoice not found");
  }

  const existing = invoices[index];
  const now = toIsoNow();

  const deliveryHistory = Array.isArray(existing.deliveryHistory)
    ? existing.deliveryHistory
    : [];

  const updatedInvoice = {
    ...existing,
    status:
      String(existing.status || "").toLowerCase() === "paid"
        ? existing.status
        : "sent",
    sentAt: existing.sentAt || now,
    lastSentAt: now,
    updated_at: now,
    deliveredVia: method,
    deliveryHistory: [
      ...deliveryHistory,
      {
        method,
        sentAt: now,
      },
    ],
  };

  invoices[index] = updatedInvoice;
  await saveInvoices(invoices);

  return updatedInvoice;
}

export async function markInvoiceAsSent(
  invoiceId: string,
  method: InvoiceDeliveryMethod = "share"
): Promise<any> {
  return updateInvoiceDelivery(invoiceId, method);
}

export async function sendInvoiceByEmail(args: {
  invoiceId: string;
  invoiceNumber?: string;
  invoiceUrl: string;
  customerEmail?: string | null;
  companyName?: string | null;
}): Promise<void> {
  const {
    invoiceId,
    invoiceNumber,
    invoiceUrl,
    customerEmail,
    companyName,
  } = args;

  const subject = `Invoice ${invoiceNumber ? `#${invoiceNumber}` : `#${invoiceId}`}`.trim();

  const body = [
    "Hello,",
    "",
    `Here is your invoice${invoiceNumber ? ` #${invoiceNumber}` : ""}.`,
    invoiceUrl,
    "",
    companyName ? "Thank you," : "Thank you for your business.",
    companyName || "",
  ]
    .filter(Boolean)
    .join("\n");

  const url = `mailto:${encode(customerEmail)}?subject=${encode(
    subject
  )}&body=${encode(body)}`;

  const canOpen = await Linking.canOpenURL(url);
  if (!canOpen) {
    throw new Error("No email app available");
  }

  await Linking.openURL(url);
  await updateInvoiceDelivery(invoiceId, "email");
}

export async function sendInvoiceBySms(args: {
  invoiceId: string;
  invoiceNumber?: string;
  invoiceUrl: string;
  customerPhone?: string | null;
}): Promise<void> {
  const { invoiceId, invoiceNumber, invoiceUrl, customerPhone } = args;

  const phoneNumber = cleanPhone(customerPhone);
  const body = `Here is your invoice${invoiceNumber ? ` #${invoiceNumber}` : ` #${invoiceId}`
    }: ${invoiceUrl}`;

  const separator = Platform.OS === "ios" ? "&" : "?";
  const url = `sms:${phoneNumber}${separator}body=${encode(body)}`;

  const canOpen = await Linking.canOpenURL(url);
  if (!canOpen) {
    throw new Error("No SMS app available");
  }

  await Linking.openURL(url);
  await updateInvoiceDelivery(invoiceId, "sms");
}

export async function shareInvoiceLink(args: {
  invoiceId: string;
  invoiceNumber?: string;
  invoiceUrl: string;
}): Promise<void> {
  const { invoiceId, invoiceNumber, invoiceUrl } = args;

  const title = invoiceNumber ? `Invoice #${invoiceNumber}` : `Invoice #${invoiceId}`;
  const message = `${title}\n${invoiceUrl}`;

  await Share.share({
    title,
    message,
    url: invoiceUrl,
  });

  await updateInvoiceDelivery(invoiceId, "share");
}