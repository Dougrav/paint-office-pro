// 🔥 FULL FILE (READY TO PASTE)

import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import * as invoicesLib from "@/lib/invoices";
import * as customersLib from "@/lib/customers";

function money(value: any) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "$0.00";
  return `$${num.toFixed(2)}`;
}

function getInvoiceId(invoice: any) {
  return (
    invoice?.id ||
    invoice?.invoiceId ||
    invoice?.invoice_id ||
    ""
  );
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

function getInvoiceAmount(invoice: any) {
  return (
    invoice?.total ??
    invoice?.amount ??
    invoice?.invoiceTotal ??
    invoice?.invoice_total ??
    invoice?.grandTotal ??
    0
  );
}

function getInvoiceStatus(invoice: any) {
  return invoice?.status || "draft";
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

function getInvoiceCustomerName(invoice: any) {
  return (
    invoice?.customerName ||
    invoice?.customer_name ||
    invoice?.customer?.name ||
    invoice?.linkedRecords?.customerName ||
    invoice?.linked_records?.customerName ||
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

export default function InvoicesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    customerId?: string;
    customerName?: string;
  }>();

  const customerId = useMemo(() => {
    const raw = params?.customerId;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params?.customerId]);

  const customerNameParam = useMemo(() => {
    const raw = params?.customerName;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params?.customerName]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [customerName, setCustomerName] = useState(customerNameParam || "");

  const loadInvoicesFn =
    (invoicesLib as any).loadInvoices ||
    (invoicesLib as any).getInvoices ||
    (invoicesLib as any).fetchInvoices;

  const loadCustomersFn =
    (customersLib as any).loadCustomers ||
    (customersLib as any).getCustomers ||
    (customersLib as any).fetchCustomers;

  const refreshData = useCallback(async () => {
    try {
      const allInvoicesRaw = loadInvoicesFn ? await loadInvoicesFn() : [];
      const allInvoices = Array.isArray(allInvoicesRaw) ? allInvoicesRaw : [];

      const allCustomersRaw = loadCustomersFn ? await loadCustomersFn() : [];
      const allCustomers = Array.isArray(allCustomersRaw) ? allCustomersRaw : [];

      if (customerId) {
        const matchedCustomer = allCustomers.find(
          (item: any) =>
            item?.id === customerId ||
            item?.customerId === customerId ||
            item?.customer_id === customerId
        );

        if (matchedCustomer?.name) {
          setCustomerName(matchedCustomer.name);
        } else if (customerNameParam) {
          setCustomerName(customerNameParam);
        }

        const filtered = allInvoices.filter((invoice: any) => {
          return getInvoiceCustomerId(invoice) === customerId;
        });

        setInvoices(filtered);
      } else {
        setInvoices(allInvoices);
      }
    } catch (error) {
      console.error("Failed to load invoices:", error);
      setInvoices([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [customerId, customerNameParam, loadCustomersFn, loadInvoicesFn]);

  useFocusEffect(
    useCallback(() => {
      refreshData();
    }, [refreshData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refreshData();
  }, [refreshData]);

  const handleBack = useCallback(() => {
    if (customerId) {
      router.push({
        pathname: "/customers/[id]",
        params: { id: customerId },
      });
      return;
    }

    router.push("/(tabs)/customers");
  }, [customerId, router]);

  const handleNewInvoice = useCallback(() => {
    if (customerId) {
      router.push({
        pathname: "/invoices/create",
        params: {
          customerId,
          customerName: customerName || customerNameParam || "",
        },
      });
      return;
    }

    router.push("/invoices/create");
  }, [customerId, customerName, customerNameParam, router]);

  const screenTitle = customerId
    ? `${customerName || "Customer"} Invoices`
    : "Invoices";

  const renderItem = ({ item }: { item: any }) => {
    const invoiceId = getInvoiceId(item);
    const invoiceTitle = getInvoiceTitle(item);
    const amount = getInvoiceAmount(item);
    const status = getInvoiceStatus(item);
    const workOrderId = getInvoiceWorkOrderId(item);
    const invoiceCustomerName = getInvoiceCustomerName(item);
    const invoiceCustomerId = getInvoiceCustomerId(item);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          router.push({
            pathname: "/invoices/[id]",
            params: {
              id: String(invoiceId),
              customerId: invoiceCustomerId, // 🔥 FIXED
            },
          })
        }
      >
        <View style={styles.cardTop}>
          <Text style={styles.cardTitle}>{invoiceTitle}</Text>
          <Text style={styles.cardAmount}>{money(amount)}</Text>
        </View>

        <Text style={styles.cardSubtext}>
          Status: {String(status).replace(/-/g, " ")}
        </Text>

        {!customerId && !!invoiceCustomerName ? (
          <Text style={styles.cardSubtext}>
            Customer: {invoiceCustomerName}
          </Text>
        ) : null}

        {!!workOrderId ? (
          <Text style={styles.cardSubtext}>Work Order: {workOrderId}</Text>
        ) : null}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Loading invoices...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          {customerId ? (
            <TouchableOpacity style={styles.backButton} onPress={handleBack}>
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          ) : null}

          <Text style={styles.title}>{screenTitle}</Text>

          <Text style={styles.subtitle}>
            {customerId ? "Customer invoices" : "All invoices"}
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleNewInvoice}
          >
            <Text style={styles.primaryButtonText}>New Invoice</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={invoices}
          keyExtractor={(item, index) =>
            String(getInvoiceId(item) || index)
          }
          renderItem={renderItem}
          contentContainerStyle={
            invoices.length === 0 ? styles.emptyListContent : styles.listContent
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No invoices found</Text>
              <Text style={styles.emptyText}>
                {customerId
                  ? "This customer does not have any invoices yet."
                  : "You do not have any invoices yet."}
              </Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

// styles unchanged...
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  container: {
    flex: 1,
    padding: 16,
  },
  header: {
    marginBottom: 16,
  },
  backButton: {
    marginBottom: 8,
  },
  backButtonText: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "600",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: "#111827",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 14,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
  },
  cardAmount: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  cardSubtext: {
    fontSize: 13,
    color: "#6B7280",
  },
  listContent: {
    paddingBottom: 40,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  emptyState: {
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 6,
  },
  emptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: "#444",
  },
});