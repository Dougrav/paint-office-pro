import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import * as invoicesLib from "@/lib/invoices";
import * as customersLib from "@/lib/customers";
import * as paymentsLib from "@/lib/payments";
import * as workOrdersLib from "@/lib/workOrders";
import { loadCompanyBranding } from "@/lib/company";
import {
  sendInvoiceByEmail,
  sendInvoiceBySms,
  shareInvoiceLink,
} from "@/lib/invoiceDelivery";

/**
 * Replace this with your real public web base URL.
 * Example:
 * const WEB_BASE_URL = "https://your-project-name.expo.app";
 */
const WEB_BASE_URL = "https://YOUR-EXPO-WEB-URL.expo.app";

type InvoiceLineItem = {
  id?: string;
  type?: "base" | "change_order" | string;
  title?: string;
  description?: string;
  amount?: number;
  source_id?: string;
};

function money(value: any) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "$0.00";
  return `$${num.toFixed(2)}`;
}

function normalizeId(value: unknown) {
  if (Array.isArray(value)) return String(value[0] ?? "");
  return String(value ?? "");
}

function getInvoiceId(invoice: any) {
  return invoice?.id || invoice?.invoiceId || invoice?.invoice_id || "";
}

function getInvoiceTitle(invoice: any) {
  return (
    invoice?.title ||
    invoice?.invoiceNumber ||
    invoice?.invoice_number ||
    invoice?.name ||
    "Invoice"
  );
}

function getInvoiceStatus(invoice: any) {
  return String(invoice?.status || "draft");
}

function getInvoiceCustomerId(invoice: any) {
  return (
    invoice?.customerId ||
    invoice?.customer_id ||
    invoice?.linkedCustomerId ||
    invoice?.customer?.id ||
    invoice?.linkedRecords?.customerId ||
    invoice?.linked_records?.customerId ||
    ""
  );
}

function getInvoiceWorkOrderId(invoice: any) {
  return (
    invoice?.workOrderId ||
    invoice?.work_order_id ||
    invoice?.linkedWorkOrderId ||
    invoice?.linkedRecords?.workOrderId ||
    invoice?.linked_records?.workOrderId ||
    ""
  );
}

function getInvoiceTotal(invoice: any) {
  return (
    invoice?.total ??
    invoice?.amount ??
    invoice?.invoiceTotal ??
    invoice?.invoice_total ??
    invoice?.grandTotal ??
    0
  );
}

function getInvoiceSubtotal(invoice: any) {
  return invoice?.subtotal ?? getInvoiceTotal(invoice);
}

function getInvoiceTax(invoice: any) {
  return invoice?.tax ?? 0;
}

function getInvoiceIssueDate(invoice: any) {
  return (
    invoice?.issueDate ||
    invoice?.issuedAt ||
    invoice?.created_at ||
    invoice?.createdAt ||
    ""
  );
}

function getInvoiceDueDate(invoice: any) {
  return invoice?.dueDate || invoice?.due_date || "";
}

function getInvoiceApprovedChangeOrdersTotal(invoice: any) {
  return (
    invoice?.approved_change_orders_total ??
    invoice?.approvedChangeOrdersTotal ??
    0
  );
}

function getInvoiceDescription(invoice: any) {
  return String(invoice?.description || "").trim();
}

function getInvoiceSentAt(invoice: any) {
  return (
    invoice?.sentAt ||
    invoice?.sent_at ||
    invoice?.lastSentAt ||
    invoice?.emailedAt ||
    invoice?.sharedAt ||
    ""
  );
}

function isInvoiceLocked(invoice: any) {
  const status = getInvoiceStatus(invoice).toLowerCase();
  return Boolean(
    getInvoiceSentAt(invoice) ||
      status === "sent" ||
      status === "paid" ||
      status === "partially paid" ||
      status === "partially-paid"
  );
}

function getLockReason(invoice: any) {
  const status = getInvoiceStatus(invoice).toLowerCase();

  if (status === "paid") {
    return "This invoice is locked because it has already been paid.";
  }

  if (status === "partially paid" || status === "partially-paid") {
    return "This invoice is locked because it has already been sent and has payment activity.";
  }

  if (getInvoiceSentAt(invoice) || status === "sent") {
    return "This invoice is locked because it has already been sent to the customer.";
  }

  return "This invoice is locked.";
}

function getCustomerName(customer: any, invoice: any) {
  return (
    customer?.name ||
    invoice?.customerName ||
    invoice?.customer_name ||
    invoice?.customer?.name ||
    "Customer"
  );
}

function getCustomerEmail(customer: any) {
  return (
    customer?.email ||
    customer?.primaryEmail ||
    customer?.emails?.[0]?.email ||
    ""
  );
}

function getCustomerPhone(customer: any) {
  return (
    customer?.phone ||
    customer?.primaryPhone ||
    customer?.phones?.[0]?.number ||
    ""
  );
}

function getLineItems(invoice: any): InvoiceLineItem[] {
  if (Array.isArray(invoice?.line_items)) return invoice.line_items;
  if (Array.isArray(invoice?.lineItems)) return invoice.lineItems;
  return [];
}

function formatDate(value: any) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString();
}

function formatDateTime(value: any) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

function getLineItemTitle(item: InvoiceLineItem, index: number) {
  return item?.title?.trim() || `Line Item ${index + 1}`;
}

function getLineItemDescription(item: InvoiceLineItem) {
  return String(item?.description || "").trim();
}

function getLineItemAmount(item: InvoiceLineItem) {
  const num = Number(item?.amount ?? 0);
  return Number.isNaN(num) ? 0 : num;
}

function getLineItemTypeLabel(item: InvoiceLineItem) {
  if (item?.type === "change_order") return "Change Order";
  return "Work Order";
}

function getBrandColor(value: any, fallback: string) {
  const str = String(value || "").trim();
  if (!str) return fallback;
  return str;
}

function buildCompanyAddress(company: any) {
  const line1 = String(company?.billingAddress1 || "").trim();
  const line2 = String(company?.billingAddress2 || "").trim();
  const city = String(company?.billingCity || "").trim();
  const state = String(company?.billingState || "").trim();
  const zip = String(company?.billingZip || "").trim();

  const cityStateZip = [city, state, zip].filter(Boolean).join(", ").replace(", ,", ",");

  return [line1, line2, cityStateZip].filter(Boolean);
}

export default function InvoiceDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; customerId?: string }>();

  const invoiceId = normalizeId(params.id);
  const customerIdFromRoute = normalizeId(params.customerId);

  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState<any>(null);
  const [customer, setCustomer] = useState<any>(null);
  const [workOrder, setWorkOrder] = useState<any>(null);
  const [companyBranding, setCompanyBranding] = useState<any>(null);
  const [totalPaid, setTotalPaid] = useState(0);

  const loadInvoicesFn =
    (invoicesLib as any).loadInvoices ||
    (invoicesLib as any).getInvoices ||
    (invoicesLib as any).fetchInvoices;

  const refreshInvoiceTotalsFn =
    (invoicesLib as any).refreshInvoiceTotals ||
    (invoicesLib as any).syncInvoiceTotals;

  const loadCustomersFn =
    (customersLib as any).loadCustomers ||
    (customersLib as any).getCustomers ||
    (customersLib as any).fetchCustomers;

  const loadWorkOrdersFn =
    (workOrdersLib as any).loadWorkOrders ||
    (workOrdersLib as any).getWorkOrders ||
    (workOrdersLib as any).fetchWorkOrders;

  const getTotalPaidForInvoiceFn =
    (paymentsLib as any).getTotalPaidForInvoice ||
    (paymentsLib as any).getInvoicePaidTotal;

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      if (refreshInvoiceTotalsFn) {
        try {
          await refreshInvoiceTotalsFn(invoiceId);
        } catch (error) {
          console.error("Failed to refresh invoice totals before load:", error);
        }
      }

      const [allInvoicesRaw, branding] = await Promise.all([
        loadInvoicesFn ? loadInvoicesFn() : Promise.resolve([]),
        loadCompanyBranding(),
      ]);

      const allInvoices = Array.isArray(allInvoicesRaw) ? allInvoicesRaw : [];
      setCompanyBranding(branding);

      const foundInvoice =
        allInvoices.find(
          (item: any) => String(getInvoiceId(item)) === invoiceId
        ) || null;

      setInvoice(foundInvoice);

      if (!foundInvoice) {
        setCustomer(null);
        setWorkOrder(null);
        setTotalPaid(0);
        return;
      }

      const invoiceCustomerId =
        getInvoiceCustomerId(foundInvoice) || customerIdFromRoute;

      if (invoiceCustomerId && loadCustomersFn) {
        const allCustomersRaw = await loadCustomersFn();
        const allCustomers = Array.isArray(allCustomersRaw)
          ? allCustomersRaw
          : [];

        const foundCustomer =
          allCustomers.find(
            (item: any) =>
              item?.id === invoiceCustomerId ||
              item?.customerId === invoiceCustomerId ||
              item?.customer_id === invoiceCustomerId
          ) || null;

        setCustomer(foundCustomer);
      } else {
        setCustomer(null);
      }

      const workOrderId = getInvoiceWorkOrderId(foundInvoice);

      if (workOrderId && loadWorkOrdersFn) {
        const allWorkOrdersRaw = await loadWorkOrdersFn();
        const allWorkOrders = Array.isArray(allWorkOrdersRaw)
          ? allWorkOrdersRaw
          : [];

        const foundWorkOrder =
          allWorkOrders.find(
            (item: any) =>
              item?.id === workOrderId ||
              item?.workOrderId === workOrderId ||
              item?.work_order_id === workOrderId
          ) || null;

        setWorkOrder(foundWorkOrder);
      } else {
        setWorkOrder(null);
      }

      if (getTotalPaidForInvoiceFn) {
        const paid = await getTotalPaidForInvoiceFn(invoiceId);
        setTotalPaid(Number(paid || 0));
      } else {
        setTotalPaid(
          Number(foundInvoice?.paidAmount || foundInvoice?.amount_paid || 0)
        );
      }
    } catch (error) {
      console.error("Failed to load invoice detail:", error);
      setInvoice(null);
      setCustomer(null);
      setWorkOrder(null);
      setCompanyBranding(null);
      setTotalPaid(0);
    } finally {
      setLoading(false);
    }
  }, [
    customerIdFromRoute,
    getTotalPaidForInvoiceFn,
    invoiceId,
    loadCustomersFn,
    loadInvoicesFn,
    loadWorkOrdersFn,
    refreshInvoiceTotalsFn,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const total = useMemo(() => getInvoiceTotal(invoice), [invoice]);
  const subtotal = useMemo(() => getInvoiceSubtotal(invoice), [invoice]);
  const tax = useMemo(() => getInvoiceTax(invoice), [invoice]);
  const approvedChangeOrdersTotal = useMemo(
    () => getInvoiceApprovedChangeOrdersTotal(invoice),
    [invoice]
  );
  const balance = useMemo(
    () => Math.max(0, Number(total || 0) - Number(totalPaid || 0)),
    [total, totalPaid]
  );

  const customerName = useMemo(
    () => getCustomerName(customer, invoice),
    [customer, invoice]
  );
  const customerEmail = useMemo(() => getCustomerEmail(customer), [customer]);
  const customerPhone = useMemo(() => getCustomerPhone(customer), [customer]);
  const invoiceDescription = useMemo(
    () => getInvoiceDescription(invoice),
    [invoice]
  );
  const lineItems = useMemo(() => getLineItems(invoice), [invoice]);
  const sentAt = useMemo(() => getInvoiceSentAt(invoice), [invoice]);
  const invoiceLocked = useMemo(() => isInvoiceLocked(invoice), [invoice]);
  const lockReason = useMemo(() => getLockReason(invoice), [invoice]);

  const companyName = useMemo(
    () => String(companyBranding?.companyName || "Paint Office Pro"),
    [companyBranding]
  );
  const companyEmail = useMemo(
    () => String(companyBranding?.email || "").trim(),
    [companyBranding]
  );
  const companyPhone = useMemo(
    () => String(companyBranding?.phone || "").trim(),
    [companyBranding]
  );
  const companyWebsite = useMemo(
    () => String(companyBranding?.website || "").trim(),
    [companyBranding]
  );
  const companyLogoUri = useMemo(
    () => String(companyBranding?.logoUri || "").trim(),
    [companyBranding]
  );
  const companyAddressLines = useMemo(
    () => buildCompanyAddress(companyBranding),
    [companyBranding]
  );
  const invoiceNotes = useMemo(
    () => String(companyBranding?.invoiceNotes || "").trim(),
    [companyBranding]
  );
  const paymentInstructions = useMemo(
    () => String(companyBranding?.paymentInstructions || "").trim(),
    [companyBranding]
  );
  const primaryColor = useMemo(
    () => getBrandColor(companyBranding?.primaryColor, "#2563EB"),
    [companyBranding]
  );
  const secondaryColor = useMemo(
    () => getBrandColor(companyBranding?.secondaryColor, "#111827"),
    [companyBranding]
  );

  const publicInvoicePath = useMemo(
    () => `/invoice-view/${invoiceId}`,
    [invoiceId]
  );

  const publicWebUrl = useMemo(() => {
    const base = String(WEB_BASE_URL || "").trim().replace(/\/+$/, "");
    return `${base}${publicInvoicePath}`;
  }, [publicInvoicePath]);

  const handleBack = useCallback(() => {
    if (customerIdFromRoute || getInvoiceCustomerId(invoice)) {
      const backCustomerId = customerIdFromRoute || getInvoiceCustomerId(invoice);
      router.push({
        pathname: "/customers/[id]",
        params: { id: String(backCustomerId) },
      });
      return;
    }

    router.push("/(tabs)/invoices");
  }, [customerIdFromRoute, invoice, router]);

  const handleOpenPublicInvoice = useCallback(async () => {
    if (!WEB_BASE_URL || WEB_BASE_URL.includes("YOUR-EXPO-WEB-URL")) {
      Alert.alert(
        "Web URL not set",
        "Replace WEB_BASE_URL at the top of this file with your real Expo web URL first."
      );
      return;
    }

    try {
      const supported = await Linking.canOpenURL(publicWebUrl);
      if (!supported) {
        Alert.alert(
          "Unavailable",
          "Could not open the invoice link on this device."
        );
        return;
      }
      await Linking.openURL(publicWebUrl);
    } catch (error) {
      console.error("Failed to open public invoice:", error);
      Alert.alert("Error", "Could not open the public invoice page.");
    }
  }, [publicWebUrl]);

  const handleShareInvoice = useCallback(async () => {
    if (!WEB_BASE_URL || WEB_BASE_URL.includes("YOUR-EXPO-WEB-URL")) {
      Alert.alert(
        "Web URL not set",
        "Replace WEB_BASE_URL at the top of this file with your real Expo web URL first."
      );
      return;
    }

    try {
      await shareInvoiceLink({
        invoiceId,
        invoiceNumber: getInvoiceTitle(invoice),
        invoiceUrl: publicWebUrl,
      });

      Alert.alert("Sent", "Invoice marked as sent.");
      await loadData();
    } catch (error) {
      console.error("Failed to share invoice:", error);
      Alert.alert("Error", "Could not share invoice.");
    }
  }, [invoice, invoiceId, publicWebUrl, loadData]);

  const handleTextInvoice = useCallback(async () => {
    if (!WEB_BASE_URL || WEB_BASE_URL.includes("YOUR-EXPO-WEB-URL")) {
      Alert.alert(
        "Web URL not set",
        "Replace WEB_BASE_URL at the top of this file with your real Expo web URL first."
      );
      return;
    }

    if (!customerPhone) {
      Alert.alert(
        "No phone number",
        "This customer does not have a phone number saved."
      );
      return;
    }

    try {
      await sendInvoiceBySms({
        invoiceId,
        invoiceNumber: getInvoiceTitle(invoice),
        invoiceUrl: publicWebUrl,
        customerPhone,
      });

      Alert.alert("Sent", "Invoice marked as sent via text.");
      await loadData();
    } catch (error) {
      console.error("Failed to text invoice:", error);
      Alert.alert("Error", "Could not send text.");
    }
  }, [customerPhone, invoice, invoiceId, publicWebUrl, loadData]);

  const handleEmailInvoice = useCallback(async () => {
    if (!WEB_BASE_URL || WEB_BASE_URL.includes("YOUR-EXPO-WEB-URL")) {
      Alert.alert(
        "Web URL not set",
        "Replace WEB_BASE_URL at the top of this file with your real Expo web URL first."
      );
      return;
    }

    if (!customerEmail) {
      Alert.alert(
        "No email",
        "This customer does not have an email address saved."
      );
      return;
    }

    try {
      await sendInvoiceByEmail({
        invoiceId,
        invoiceNumber: getInvoiceTitle(invoice),
        invoiceUrl: publicWebUrl,
        customerEmail,
        companyName,
      });

      Alert.alert("Sent", "Invoice marked as sent via email.");
      await loadData();
    } catch (error) {
      console.error("Failed to email invoice:", error);
      Alert.alert("Error", "Could not send email.");
    }
  }, [companyName, customerEmail, invoice, invoiceId, publicWebUrl, loadData]);

  const handleAttemptEditLockedInvoice = useCallback(() => {
    Alert.alert(
      "Invoice Locked",
      "This invoice is locked after being sent. To change price or scope, use a change order and then send the updated invoice again."
    );
  }, []);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Loading invoice...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!invoice) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Invoice not found</Text>
            <Text style={styles.emptyText}>
              The invoice could not be loaded.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.container}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.brandHeaderCard}>
            <View style={styles.brandHeaderTop}>
              <View style={styles.brandHeaderTextWrap}>
                <Text style={[styles.brandCompanyName, { color: secondaryColor }]}>
                  {companyName}
                </Text>
                {companyBranding?.legalBusinessName ? (
                  <Text style={styles.brandLegalName}>
                    {companyBranding.legalBusinessName}
                  </Text>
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

            {companyAddressLines.length > 0 ? (
              <View style={styles.brandSectionBlock}>
                {companyAddressLines.map((line, index) => (
                  <Text key={`${line}-${index}`} style={styles.brandMeta}>
                    {line}
                  </Text>
                ))}
              </View>
            ) : null}

            <View style={styles.brandSectionBlock}>
              {companyPhone ? (
                <Text style={styles.brandMeta}>{companyPhone}</Text>
              ) : null}
              {companyEmail ? (
                <Text style={styles.brandMeta}>{companyEmail}</Text>
              ) : null}
              {companyWebsite ? (
                <Text style={styles.brandMeta}>{companyWebsite}</Text>
              ) : null}
            </View>

            <View
              style={[
                styles.brandAccentBar,
                { backgroundColor: primaryColor },
              ]}
            />
          </View>

          <View style={styles.headerCard}>
            <View style={styles.headerTopRow}>
              <View style={styles.headerTextWrap}>
                <Text style={styles.pageTitle}>{getInvoiceTitle(invoice)}</Text>
                <Text style={styles.pageSubtitle}>Invoice ID: {invoiceId}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>
                  {String(getInvoiceStatus(invoice)).replace(/-/g, " ")}
                </Text>
              </View>
            </View>

            <View style={styles.headerMetaRow}>
              <View style={styles.metaBlock}>
                <Text style={styles.metaLabel}>Issue Date</Text>
                <Text style={styles.metaValue}>
                  {formatDate(getInvoiceIssueDate(invoice))}
                </Text>
              </View>
              <View style={styles.metaBlock}>
                <Text style={styles.metaLabel}>Due Date</Text>
                <Text style={styles.metaValue}>
                  {formatDate(getInvoiceDueDate(invoice))}
                </Text>
              </View>
            </View>

            {invoiceLocked ? (
              <View style={styles.lockBanner}>
                <Text style={styles.lockBannerTitle}>Invoice Locked</Text>
                <Text style={styles.lockBannerText}>{lockReason}</Text>
                {sentAt ? (
                  <Text style={styles.lockBannerMeta}>
                    Sent: {formatDateTime(sentAt)}
                  </Text>
                ) : null}
              </View>
            ) : (
              <View style={styles.draftBanner}>
                <Text style={styles.draftBannerTitle}>Draft Invoice</Text>
                <Text style={styles.draftBannerText}>
                  This invoice is still editable until it is sent.
                </Text>
              </View>
            )}
          </View>

          <View style={styles.actionCard}>
            <Text style={styles.sectionTitle}>Send Invoice</Text>
            <Text style={styles.sectionText}>
              This uses your web invoice link so customers can open it in a
              browser without installing the app.
            </Text>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleShareInvoice}
            >
              <Text style={styles.primaryButtonText}>
                {invoiceLocked ? "Resend Invoice" : "Send Invoice"}
              </Text>
            </TouchableOpacity>

            <View style={styles.actionGrid}>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleTextInvoice}
              >
                <Text style={styles.secondaryButtonText}>Text</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={handleEmailInvoice}
              >
                <Text style={styles.secondaryButtonText}>Email</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.ghostButton}
              onPress={handleOpenPublicInvoice}
            >
              <Text style={styles.ghostButtonText}>Open Invoice Page</Text>
            </TouchableOpacity>

            <View style={styles.linkBox}>
              <Text style={styles.linkLabel}>Invoice Link</Text>
              <Text style={styles.linkValue}>{publicWebUrl}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Invoice Status</Text>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Status</Text>
              <Text style={styles.rowValueStrong}>
                {String(getInvoiceStatus(invoice)).replace(/-/g, " ")}
              </Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Locked</Text>
              <Text style={styles.rowValue}>{invoiceLocked ? "Yes" : "No"}</Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Sent At</Text>
              <Text style={styles.rowValue}>{formatDateTime(sentAt)}</Text>
            </View>

            {invoiceLocked ? (
              <TouchableOpacity
                style={styles.lockInfoButton}
                onPress={handleAttemptEditLockedInvoice}
              >
                <Text style={styles.lockInfoButtonText}>
                  Why is this invoice locked?
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Customer</Text>
            <Text style={styles.valuePrimary}>{customerName}</Text>
            <Text style={styles.valueSecondary}>
              {customerEmail || "No email saved"}
            </Text>
            <Text style={styles.valueSecondary}>
              {customerPhone || "No phone saved"}
            </Text>
          </View>

          {workOrder ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Work Order</Text>
              <Text style={styles.valuePrimary}>
                {workOrder?.title ||
                  workOrder?.name ||
                  workOrder?.description ||
                  workOrder?.customerName ||
                  "Work Order"}
              </Text>
              <Text style={styles.valueSecondary}>
                ID: {workOrder?.id || workOrder?.workOrderId || ""}
              </Text>
            </View>
          ) : null}

          {lineItems.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Invoice Items</Text>

              {lineItems.map((item, index) => {
                const title = getLineItemTitle(item, index);
                const description = getLineItemDescription(item);
                const amount = getLineItemAmount(item);
                const typeLabel = getLineItemTypeLabel(item);

                return (
                  <View
                    key={item?.id || `${title}-${index}`}
                    style={styles.lineItemCard}
                  >
                    <View style={styles.lineItemTopRow}>
                      <View style={styles.lineItemTextWrap}>
                        <Text style={styles.lineItemTitle}>{title}</Text>
                        <Text style={styles.lineItemType}>{typeLabel}</Text>
                      </View>
                      <Text style={styles.lineItemAmount}>{money(amount)}</Text>
                    </View>

                    {description ? (
                      <Text style={styles.lineItemDescription}>
                        {description}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Totals</Text>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Base Work Order</Text>
              <Text style={styles.rowValue}>{money(subtotal)}</Text>
            </View>

            {Number(approvedChangeOrdersTotal) > 0 ? (
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Approved Change Orders</Text>
                <Text style={styles.rowValue}>
                  {money(approvedChangeOrdersTotal)}
                </Text>
              </View>
            ) : null}

            {Number(tax) > 0 ? (
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Tax</Text>
                <Text style={styles.rowValue}>{money(tax)}</Text>
              </View>
            ) : null}

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Total</Text>
              <Text style={styles.rowValueStrong}>{money(total)}</Text>
            </View>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Paid</Text>
              <Text style={styles.rowValue}>-{money(totalPaid)}</Text>
            </View>

            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Balance Due</Text>
              <Text style={styles.balanceValue}>{money(balance)}</Text>
            </View>
          </View>

          {invoiceDescription ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.sectionText}>{invoiceDescription}</Text>
            </View>
          ) : null}

          {invoiceNotes ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Invoice Notes</Text>
              <Text style={styles.sectionText}>{invoiceNotes}</Text>
            </View>
          ) : null}

          {paymentInstructions ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Payment Instructions</Text>
              <Text style={styles.sectionText}>{paymentInstructions}</Text>
            </View>
          ) : null}

          {invoiceLocked ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Change Policy</Text>
              <Text style={styles.sectionText}>
                This invoice is read-only after send. If price or scope changes,
                create a change order, refresh invoice totals, and resend the
                invoice link.
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  scrollContent: {
    paddingBottom: 40,
  },
  container: {
    flexGrow: 1,
    padding: 16,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: "#444",
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  backButtonText: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "600",
  },
  brandHeaderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  brandHeaderTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  brandHeaderTextWrap: {
    flex: 1,
  },
  companyLogo: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
  },
  brandCompanyName: {
    fontSize: 24,
    fontWeight: "800",
  },
  brandLegalName: {
    marginTop: 4,
    fontSize: 13,
    color: "#6B7280",
  },
  brandSectionBlock: {
    marginTop: 10,
  },
  brandMeta: {
    fontSize: 14,
    lineHeight: 20,
    color: "#4B5563",
  },
  brandAccentBar: {
    height: 6,
    borderRadius: 999,
    marginTop: 14,
  },
  headerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },
  headerTextWrap: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
  },
  pageSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#6B7280",
  },
  statusBadge: {
    backgroundColor: "#EEF2FF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#3730A3",
    textTransform: "capitalize",
  },
  headerMetaRow: {
    flexDirection: "row",
    gap: 16,
  },
  metaBlock: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 4,
  },
  metaValue: {
    fontSize: 14,
    color: "#111827",
  },
  lockBanner: {
    marginTop: 16,
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#F59E0B",
    borderRadius: 12,
    padding: 12,
  },
  lockBannerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#92400E",
    marginBottom: 4,
  },
  lockBannerText: {
    fontSize: 14,
    lineHeight: 20,
    color: "#92400E",
  },
  lockBannerMeta: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "600",
    color: "#92400E",
  },
  draftBanner: {
    marginTop: 16,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#10B981",
    borderRadius: 12,
    padding: 12,
  },
  draftBannerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#065F46",
    marginBottom: 4,
  },
  draftBannerText: {
    fontSize: 14,
    lineHeight: 20,
    color: "#065F46",
  },
  actionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 10,
  },
  sectionText: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: "#111827",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    marginTop: 14,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  actionGrid: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  ghostButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    marginTop: 10,
  },
  ghostButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2563EB",
  },
  linkBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  linkLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: 6,
  },
  linkValue: {
    fontSize: 13,
    color: "#111827",
  },
  lockInfoButton: {
    marginTop: 10,
    alignSelf: "flex-start",
  },
  lockInfoButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2563EB",
  },
  valuePrimary: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  valueSecondary: {
    fontSize: 14,
    color: "#4B5563",
    marginBottom: 2,
  },
  lineItemCard: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    backgroundColor: "#FAFAFA",
  },
  lineItemTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  lineItemTextWrap: {
    flex: 1,
  },
  lineItemTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  lineItemType: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
    textTransform: "uppercase",
  },
  lineItemDescription: {
    marginTop: 8,
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  lineItemAmount: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 7,
  },
  rowLabel: {
    fontSize: 14,
    color: "#4B5563",
  },
  rowValue: {
    fontSize: 14,
    color: "#111827",
    flexShrink: 1,
    textAlign: "right",
  },
  rowValueStrong: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
    flexShrink: 1,
    textAlign: "right",
  },
  balanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  balanceLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  balanceValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
});