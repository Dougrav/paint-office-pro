import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Linking,
  StyleSheet,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import { loadInvoices } from "@/lib/invoices";
import { loadCustomers } from "@/lib/customers";
import { loadWorkOrders } from "@/lib/workOrders";
import { getTotalPaidForInvoice, loadPayments } from "@/lib/payments";
import { loadCompanyBranding } from "@/lib/company";

type AnyRecord = Record<string, any>;

type DisplayLineItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
  kind?: "standard" | "change-order" | "deposit" | "payment";
};

type DisplayPayment = {
  id: string;
  amount: number;
  paymentDate: string;
  method?: string;
  note?: string;
};

export default function InvoiceViewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState<AnyRecord | null>(null);
  const [customer, setCustomer] = useState<AnyRecord | null>(null);
  const [workOrder, setWorkOrder] = useState<AnyRecord | null>(null);
  const [companyBranding, setCompanyBranding] = useState<AnyRecord | null>(null);
  const [totalPaid, setTotalPaid] = useState(0);
  const [payments, setPayments] = useState<DisplayPayment[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [id]);

  async function loadData() {
    if (!id) {
      setError("Invoice ID missing");
      setLoading(false);
      return;
    }

    try {
      const [invoices, branding] = await Promise.all([
        loadInvoices(),
        loadCompanyBranding(),
      ]);

      const found = invoices.find((i: AnyRecord) => i.id === id);

      if (!found) {
        setError("Invoice not found");
        setLoading(false);
        return;
      }

      setInvoice(found);
      setCompanyBranding(branding);

      const customerId =
        found.customerId ||
        found.customer_id ||
        found.linkedCustomerId ||
        found.customer?.id ||
        "";

      if (customerId) {
        const customers = await loadCustomers();
        const foundCustomer =
          customers.find(
            (c: AnyRecord) =>
              c.id === customerId ||
              c.customerId === customerId ||
              c.customer_id === customerId
          ) || null;
        setCustomer(foundCustomer);
      }

      const workOrderId =
        found.workOrderId ||
        found.work_order_id ||
        found.linkedWorkOrderId ||
        "";

      if (workOrderId) {
        const workOrders = await loadWorkOrders();
        const foundWorkOrder =
          workOrders.find(
            (w: AnyRecord) =>
              w.id === workOrderId ||
              w.workOrderId === workOrderId ||
              w.work_order_id === workOrderId
          ) || null;
        setWorkOrder(foundWorkOrder);
      }

      const paid = await getTotalPaidForInvoice(id);
      setTotalPaid(toNumber(paid));

      try {
        const allPayments = await loadPayments();
        const invoicePayments = (allPayments || [])
          .filter(
            (p: AnyRecord) =>
              p.invoiceId === id ||
              p.invoice_id === id
          )
          .map((p: AnyRecord) => ({
            id: String(p.id || `${p.invoiceId || p.invoice_id}-${p.paymentDate}-${p.amount}`),
            amount: toNumber(p.amount),
            paymentDate: String(
              p.paymentDate || p.payment_date || p.created_at || ""
            ),
            method: p.method ? String(p.method) : undefined,
            note: p.note ? String(p.note) : undefined,
          }));
        setPayments(invoicePayments);
      } catch {
        setPayments([]);
      }
    } catch (err) {
      setError("Failed to load invoice");
    } finally {
      setLoading(false);
    }
  }

  const lineItems = useMemo(() => buildLineItems(invoice), [invoice]);

  const subtotal = useMemo(() => {
    if (!invoice) return 0;
    if (hasNumber(invoice.subtotal)) return toNumber(invoice.subtotal);

    const itemsSubtotal = lineItems.reduce((sum, item) => sum + toNumber(item.total), 0);
    return itemsSubtotal;
  }, [invoice, lineItems]);

  const tax = useMemo(() => {
    if (!invoice) return 0;
    return toNumber(
      invoice.tax ??
        invoice.taxAmount ??
        invoice.salesTax ??
        0
    );
  }, [invoice]);

  const total = useMemo(() => {
    if (!invoice) return 0;
    if (hasNumber(invoice.total)) return toNumber(invoice.total);
    if (hasNumber(invoice.amount)) return toNumber(invoice.amount);
    if (hasNumber(invoice.invoiceTotal)) return toNumber(invoice.invoiceTotal);
    return subtotal + tax;
  }, [invoice, subtotal, tax]);

  const balance = Math.max(0, total - totalPaid);

  const sentAt = getSentAt(invoice);
  const createdAt = invoice?.created_at || invoice?.createdAt || "";
  const dueDate = invoice?.dueDate || invoice?.due_date || "";
  const invoiceNumber =
    invoice?.invoice_number ||
    invoice?.invoiceNumber ||
    invoice?.number ||
    invoice?.id ||
    "";
  const depositRequested = toNumber(
    invoice?.depositAmount ??
      invoice?.deposit ??
      invoice?.requestedDeposit ??
      0
  );

  const companyName = String(companyBranding?.companyName || "Paint Office Pro");
  const legalBusinessName = String(companyBranding?.legalBusinessName || "").trim();
  const ownerName = String(companyBranding?.ownerName || "").trim();
  const companyEmail = String(companyBranding?.email || "").trim();
  const companyPhone = String(companyBranding?.phone || "").trim();
  const companyWebsite = String(companyBranding?.website || "").trim();
  const companyLogoUri = String(companyBranding?.logoUri || "").trim();
  const companyAddress1 = String(companyBranding?.billingAddress1 || "").trim();
  const companyAddress2 = String(companyBranding?.billingAddress2 || "").trim();
  const companyCity = String(companyBranding?.billingCity || "").trim();
  const companyState = String(companyBranding?.billingState || "").trim();
  const companyZip = String(companyBranding?.billingZip || "").trim();
  const invoiceNotes = String(companyBranding?.invoiceNotes || "").trim();
  const paymentInstructions = String(companyBranding?.paymentInstructions || "").trim();
  const primaryColor = String(companyBranding?.primaryColor || "#2563EB").trim() || "#2563EB";
  const secondaryColor =
    String(companyBranding?.secondaryColor || "#111827").trim() || "#111827";

  const companyAddressLines = useMemo(() => {
    const cityStateZip = [companyCity, companyState, companyZip]
      .filter(Boolean)
      .join(", ")
      .replace(", ,", ",");
    return [companyAddress1, companyAddress2, cityStateZip].filter(Boolean);
  }, [companyAddress1, companyAddress2, companyCity, companyState, companyZip]);

  function money(val: any) {
    const n = toNumber(val);
    return `$${n.toFixed(2)}`;
  }

  function handlePayNow() {
    if (invoice?.paymentLink) {
      Linking.openURL(invoice.paymentLink);
    } else {
      Alert.alert(
        "Payment",
        "Online payment is not connected yet. Please contact us to pay this invoice."
      );
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading invoice...</Text>
      </SafeAreaView>
    );
  }

  if (error || !invoice) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errorTitle}>Invoice Not Found</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.link}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.sheet}>
          <View style={styles.brandHeader}>
            <View style={styles.brandHeaderLeft}>
              <Text style={[styles.companyName, { color: secondaryColor }]}>
                {companyName}
              </Text>

              {legalBusinessName ? (
                <Text style={styles.brandSubtext}>{legalBusinessName}</Text>
              ) : null}

              {ownerName ? (
                <Text style={styles.brandSubtext}>Owner: {ownerName}</Text>
              ) : null}

              {companyAddressLines.length > 0 ? (
                <View style={styles.brandAddressBlock}>
                  {companyAddressLines.map((line, index) => (
                    <Text key={`${line}-${index}`} style={styles.brandSubtext}>
                      {line}
                    </Text>
                  ))}
                </View>
              ) : null}

              {companyPhone ? (
                <Text style={styles.brandSubtext}>{companyPhone}</Text>
              ) : null}
              {companyEmail ? (
                <Text style={styles.brandSubtext}>{companyEmail}</Text>
              ) : null}
              {companyWebsite ? (
                <Text style={styles.brandSubtext}>{companyWebsite}</Text>
              ) : null}
            </View>

            {companyLogoUri ? (
              <Image
                source={{ uri: companyLogoUri }}
                style={styles.companyLogo}
                resizeMode="contain"
              />
            ) : null}
          </View>

          <View
            style={[
              styles.brandAccentBar,
              { backgroundColor: primaryColor },
            ]}
          />

          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <Text style={styles.title}>INVOICE</Text>
              <Text style={styles.invoiceNumber}>#{invoiceNumber}</Text>
            </View>

            <View style={styles.headerRight}>
              <StatusPill
                label={sentAt ? "Sent" : "Draft"}
                variant={sentAt ? "success" : "muted"}
              />
              {balance <= 0 ? (
                <StatusPill label="Paid" variant="success" />
              ) : totalPaid > 0 ? (
                <StatusPill label="Partially Paid" variant="warning" />
              ) : (
                <StatusPill label="Open" variant="default" />
              )}
            </View>
          </View>

          <View style={styles.metaGrid}>
            <View style={styles.metaCard}>
              <Text style={styles.metaLabel}>Bill To</Text>
              <Text style={styles.metaPrimary}>
                {customer?.name ||
                  invoice?.customerName ||
                  invoice?.customer_name ||
                  "Customer"}
              </Text>
              {!!customer?.email && <Text style={styles.metaText}>{customer.email}</Text>}
              {!!customer?.phone && <Text style={styles.metaText}>{customer.phone}</Text>}
              {!!customer?.address && <Text style={styles.metaText}>{customer.address}</Text>}
            </View>

            <View style={styles.metaCard}>
              <Text style={styles.metaLabel}>Invoice Details</Text>
              {!!createdAt && (
                <InfoRow label="Created" value={formatDate(createdAt)} />
              )}
              {!!dueDate && (
                <InfoRow label="Due" value={formatDate(dueDate)} />
              )}
              {!!sentAt && (
                <InfoRow label="Sent" value={formatDateTime(sentAt)} />
              )}
              {workOrder && (
                <InfoRow
                  label="Work Order"
                  value={String(
                    workOrder.title ||
                      workOrder.workOrderNumber ||
                      workOrder.id
                  )}
                />
              )}
            </View>
          </View>

          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Line Items</Text>

            <View style={styles.tableHeader}>
              <Text style={[styles.th, styles.descCol]}>Description</Text>
              <Text style={[styles.th, styles.qtyCol]}>Qty</Text>
              <Text style={[styles.th, styles.priceCol]}>Unit</Text>
              <Text style={[styles.th, styles.totalCol]}>Amount</Text>
            </View>

            {lineItems.length > 0 ? (
              lineItems.map((item) => (
                <View key={item.id} style={styles.tableRow}>
                  <View style={styles.descCol}>
                    <Text style={styles.rowTitle}>{item.description}</Text>
                    {item.kind === "change-order" && (
                      <Text style={styles.rowSubtext}>Approved change order</Text>
                    )}
                  </View>
                  <Text style={[styles.td, styles.qtyCol]}>{formatQty(item.quantity)}</Text>
                  <Text style={[styles.td, styles.priceCol]}>{money(item.unitPrice)}</Text>
                  <Text style={[styles.td, styles.totalCol]}>{money(item.total)}</Text>
                </View>
              ))
            ) : (
              <View style={styles.emptyRow}>
                <Text style={styles.emptyText}>No line items available.</Text>
              </View>
            )}

            <View style={styles.paymentSummaryWrap}>
              {depositRequested > 0 && (
                <SummaryRow
                  label="Requested Deposit"
                  value={money(depositRequested)}
                  subtle
                />
              )}

              {payments.length > 0 ? (
                <>
                  <View style={styles.subSectionSpacer} />
                  <Text style={styles.paymentHeading}>Payments Received</Text>
                  {payments.map((payment) => (
                    <View key={payment.id} style={styles.paymentRow}>
                      <View style={styles.paymentLeft}>
                        <Text style={styles.paymentTitle}>
                          Partial Payment
                        </Text>
                        <Text style={styles.paymentMeta}>
                          {formatDate(payment.paymentDate)}
                          {payment.method ? ` • ${payment.method}` : ""}
                        </Text>
                        {!!payment.note && (
                          <Text style={styles.paymentNote}>{payment.note}</Text>
                        )}
                      </View>
                      <Text style={styles.paymentAmount}>-{money(payment.amount)}</Text>
                    </View>
                  ))}
                </>
              ) : totalPaid > 0 ? (
                <>
                  <View style={styles.subSectionSpacer} />
                  <Text style={styles.paymentHeading}>Payments Received</Text>
                  <View style={styles.paymentRow}>
                    <View style={styles.paymentLeft}>
                      <Text style={styles.paymentTitle}>Payment Applied</Text>
                    </View>
                    <Text style={styles.paymentAmount}>-{money(totalPaid)}</Text>
                  </View>
                </>
              ) : null}
            </View>
          </View>

          <View style={styles.totalsCard}>
            <SummaryRow label="Subtotal" value={money(subtotal)} />
            {tax > 0 && <SummaryRow label="Tax" value={money(tax)} />}
            <SummaryRow label="Invoice Total" value={money(total)} strong />
            <SummaryRow label="Paid" value={`-${money(totalPaid)}`} />
            <View style={styles.divider} />
            <SummaryRow label="Balance Due" value={money(balance)} strong large />
          </View>

          {(String(invoice?.notes || "").trim() || invoiceNotes) ? (
            <View style={styles.notesCard}>
              <Text style={styles.sectionTitle}>Notes</Text>
              {String(invoice?.notes || "").trim() ? (
                <Text style={styles.notesText}>{String(invoice.notes)}</Text>
              ) : null}
              {invoiceNotes ? (
                <Text style={[styles.notesText, String(invoice?.notes || "").trim() ? styles.noteSpacer : null]}>
                  {invoiceNotes}
                </Text>
              ) : null}
            </View>
          ) : null}

          {paymentInstructions ? (
            <View style={styles.notesCard}>
              <Text style={styles.sectionTitle}>Payment Instructions</Text>
              <Text style={styles.notesText}>{paymentInstructions}</Text>
            </View>
          ) : null}

          {balance > 0 && (
            <TouchableOpacity style={styles.payBtn} onPress={handlePayNow}>
              <Text style={styles.payText}>Pay Now {money(balance)}</Text>
            </TouchableOpacity>
          )}

          <Text style={styles.footer}>
            Thank you for your business.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function buildLineItems(invoice: AnyRecord | null): DisplayLineItem[] {
  if (!invoice) return [];

  const rawSources = [
    ...(Array.isArray(invoice.line_items) ? invoice.line_items : []),
    ...(Array.isArray(invoice.lineItems) ? invoice.lineItems : []),
    ...(Array.isArray(invoice.items) ? invoice.items : []),
  ];

  const normalized = rawSources.map((item: AnyRecord, index: number) =>
    normalizeLineItem(item, index)
  );

  const approvedChangeOrders = Array.isArray(invoice.changeOrders)
    ? invoice.changeOrders
        .filter((co: AnyRecord) => {
          const status = String(co?.status || "").toLowerCase();
          return status === "approved";
        })
        .map((co: AnyRecord, index: number) => {
          const amount = toNumber(
            co.amount ??
              co.total ??
              co.price ??
              co.value ??
              0
          );

          return {
            id: String(co.id || `co-${index}`),
            description:
              String(
                co.title ||
                  co.name ||
                  co.description ||
                  "Approved Change Order"
              ) || "Approved Change Order",
            quantity: 1,
            unitPrice: amount,
            total: amount,
            kind: "change-order" as const,
          };
        })
    : [];

  const merged = [...normalized, ...approvedChangeOrders]
    .filter((item) => item.total !== 0 || item.description.trim().length > 0);

  if (merged.length > 0) return merged;

  const fallbackTotal = toNumber(
    invoice.subtotal ??
      invoice.total ??
      invoice.amount ??
      invoice.invoiceTotal ??
      0
  );

  if (fallbackTotal > 0) {
    return [
      {
        id: "default-line-item",
        description:
          String(invoice.title || invoice.description || "Invoice Item"),
        quantity: 1,
        unitPrice: fallbackTotal,
        total: fallbackTotal,
        kind: "standard",
      },
    ];
  }

  return [];
}

function normalizeLineItem(item: AnyRecord, index: number): DisplayLineItem {
  const quantity = toNumber(item.quantity ?? item.qty ?? 1) || 1;
  const unitPrice = toNumber(
    item.unitPrice ??
      item.rate ??
      item.price ??
      item.amount ??
      item.unit_cost ??
      0
  );

  const explicitTotal = item.total ?? item.lineTotal ?? item.amountTotal;
  const total =
    explicitTotal !== undefined && explicitTotal !== null
      ? toNumber(explicitTotal)
      : quantity * unitPrice;

  return {
    id: String(item.id || `line-${index}`),
    description: String(
      item.description ||
        item.name ||
        item.title ||
        "Line Item"
    ),
    quantity,
    unitPrice,
    total,
    kind:
      item.type === "change_order" ? "change-order" : "standard",
  };
}

function getSentAt(invoice: AnyRecord | null): string | null {
  if (!invoice) return null;

  return (
    invoice.sentAt ||
    invoice.sent_at ||
    invoice.lastSentAt ||
    invoice.emailedAt ||
    invoice.sharedAt ||
    (String(invoice.status || "").toLowerCase() === "sent"
      ? invoice.updated_at || invoice.created_at || new Date().toISOString()
      : null)
  );
}

function hasNumber(value: any) {
  return value !== undefined && value !== null && value !== "" && !isNaN(Number(value));
}

function toNumber(value: any): number {
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}

function formatQty(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function formatDate(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString();
}

function formatDateTime(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function SummaryRow({
  label,
  value,
  strong,
  large,
  subtle,
}: {
  label: string;
  value: string;
  strong?: boolean;
  large?: boolean;
  subtle?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <Text
        style={[
          styles.summaryLabel,
          strong && styles.summaryStrong,
          large && styles.summaryLarge,
          subtle && styles.summarySubtle,
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.summaryValue,
          strong && styles.summaryStrong,
          large && styles.summaryLarge,
          subtle && styles.summarySubtle,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

function StatusPill({
  label,
  variant,
}: {
  label: string;
  variant: "default" | "success" | "warning" | "muted";
}) {
  return (
    <View
      style={[
        styles.statusPill,
        variant === "default" && styles.statusDefault,
        variant === "success" && styles.statusSuccess,
        variant === "warning" && styles.statusWarning,
        variant === "muted" && styles.statusMuted,
      ]}
    >
      <Text
        style={[
          styles.statusText,
          variant === "muted" && styles.statusTextMuted,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#EEF2F7",
  },

  page: {
    padding: 16,
    alignItems: "center",
  },

  sheet: {
    width: "100%",
    maxWidth: 980,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 20,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#EEF2F7",
    padding: 24,
  },

  loadingText: {
    marginTop: 10,
    color: "#4B5563",
  },

  brandHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    marginBottom: 10,
    flexWrap: "wrap",
  },

  brandHeaderLeft: {
    flex: 1,
    minWidth: 240,
  },

  companyLogo: {
    width: 96,
    height: 96,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
  },

  companyName: {
    fontSize: 28,
    fontWeight: "800",
  },

  brandSubtext: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: "#4B5563",
  },

  brandAddressBlock: {
    marginTop: 6,
  },

  brandAccentBar: {
    height: 6,
    borderRadius: 999,
    marginBottom: 20,
  },

  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 20,
    flexWrap: "wrap",
  },

  headerLeft: {
    flexShrink: 1,
  },

  headerRight: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },

  title: {
    fontSize: 30,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: 0.6,
  },

  invoiceNumber: {
    marginTop: 4,
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "600",
  },

  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },

  statusDefault: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },

  statusSuccess: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
  },

  statusWarning: {
    backgroundColor: "#FFF7ED",
    borderColor: "#FED7AA",
  },

  statusMuted: {
    backgroundColor: "#F3F4F6",
    borderColor: "#E5E7EB",
  },

  statusText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111827",
  },

  statusTextMuted: {
    color: "#4B5563",
  },

  metaGrid: {
    flexDirection: "row",
    gap: 16,
    flexWrap: "wrap",
    marginBottom: 20,
  },

  metaCard: {
    flex: 1,
    minWidth: 280,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 14,
    padding: 14,
  },

  metaLabel: {
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    color: "#6B7280",
    fontWeight: "700",
    marginBottom: 10,
  },

  metaPrimary: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },

  metaText: {
    fontSize: 14,
    color: "#374151",
    marginBottom: 2,
  },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 4,
  },

  infoLabel: {
    color: "#6B7280",
    fontSize: 14,
  },

  infoValue: {
    color: "#111827",
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
    textAlign: "right",
  },

  sectionBlock: {
    marginBottom: 20,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },

  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
  },

  th: {
    fontSize: 12,
    fontWeight: "800",
    color: "#6B7280",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    paddingHorizontal: 8,
  },

  tableRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
  },

  emptyRow: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: "#F1F5F9",
  },

  emptyText: {
    color: "#6B7280",
    fontSize: 14,
  },

  td: {
    fontSize: 14,
    color: "#111827",
    paddingHorizontal: 8,
  },

  descCol: {
    flex: 1.9,
    paddingHorizontal: 8,
  },

  qtyCol: {
    width: 62,
    textAlign: "right",
  },

  priceCol: {
    width: 96,
    textAlign: "right",
  },

  totalCol: {
    width: 110,
    textAlign: "right",
  },

  rowTitle: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "600",
  },

  rowSubtext: {
    marginTop: 3,
    fontSize: 12,
    color: "#6B7280",
  },

  paymentSummaryWrap: {
    marginTop: 14,
  },

  subSectionSpacer: {
    height: 10,
  },

  paymentHeading: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },

  paymentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: "#F3F4F6",
  },

  paymentLeft: {
    flex: 1,
  },

  paymentTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },

  paymentMeta: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },

  paymentNote: {
    fontSize: 12,
    color: "#4B5563",
    marginTop: 2,
  },

  paymentAmount: {
    fontSize: 14,
    fontWeight: "700",
    color: "#065F46",
  },

  totalsCard: {
    marginTop: 4,
    marginLeft: "auto",
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FAFAFA",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 14,
  },

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },

  summaryLabel: {
    fontSize: 14,
    color: "#374151",
  },

  summaryValue: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "600",
    textAlign: "right",
  },

  summaryStrong: {
    fontWeight: "800",
    color: "#111827",
  },

  summaryLarge: {
    fontSize: 18,
  },

  summarySubtle: {
    color: "#6B7280",
  },

  divider: {
    height: 1,
    backgroundColor: "#E5E7EB",
    marginVertical: 6,
  },

  notesCard: {
    marginTop: 20,
    backgroundColor: "#FAFAFA",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 14,
    padding: 14,
  },

  notesText: {
    fontSize: 14,
    lineHeight: 21,
    color: "#374151",
  },

  noteSpacer: {
    marginTop: 10,
  },

  payBtn: {
    marginTop: 20,
    backgroundColor: "#111827",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
  },

  payText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },

  footer: {
    marginTop: 18,
    textAlign: "center",
    color: "#6B7280",
    fontSize: 13,
  },

  errorTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },

  link: {
    color: "#2563EB",
    marginTop: 12,
    fontWeight: "600",
  },
});