import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import * as customersLib from "@/lib/customers";
import * as workOrdersLib from "@/lib/workOrders";
import * as invoicesLib from "@/lib/invoices";

function money(value: any) {
  const num = Number(value || 0);
  if (Number.isNaN(num)) return "0.00";
  return num.toFixed(2);
}

export default function CreateInvoiceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    customerId?: string;
    customerName?: string;
  }>();

  const paramCustomerId = useMemo(() => {
    const raw = params?.customerId;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params?.customerId]);

  const paramCustomerName = useMemo(() => {
    const raw = params?.customerName;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params?.customerName]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [customers, setCustomers] = useState<any[]>([]);
  const [workOrders, setWorkOrders] = useState<any[]>([]);

  const [customerPickerVisible, setCustomerPickerVisible] = useState(false);
  const [workOrderPickerVisible, setWorkOrderPickerVisible] = useState(false);

  const [selectedCustomerId, setSelectedCustomerId] = useState(
    paramCustomerId || ""
  );
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState("");

  const [title, setTitle] = useState("Invoice");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");

  const loadCustomersFn =
    (customersLib as any).loadCustomers ||
    (customersLib as any).getCustomers ||
    (customersLib as any).fetchCustomers;

  const loadWorkOrdersFn =
    (workOrdersLib as any).loadWorkOrders ||
    (workOrdersLib as any).getWorkOrders ||
    (workOrdersLib as any).fetchWorkOrders;

  const loadInvoicesFn =
    (invoicesLib as any).loadInvoices ||
    (invoicesLib as any).getInvoices ||
    (invoicesLib as any).fetchInvoices;

  const createInvoiceFn =
    (invoicesLib as any).createInvoice ||
    (invoicesLib as any).addInvoice ||
    (invoicesLib as any).saveInvoice;

  const getNextInvoiceNumber = useCallback(async () => {
    try {
      const existing = loadInvoicesFn ? await loadInvoicesFn() : [];
      const count = Array.isArray(existing) ? existing.length + 1 : 1;
      return `INV-${String(count).padStart(4, "0")}`;
    } catch {
      return `INV-${String(1).padStart(4, "0")}`;
    }
  }, [loadInvoicesFn]);

  const hydrate = useCallback(async () => {
    try {
      const allCustomers = loadCustomersFn ? await loadCustomersFn() : [];
      const allWorkOrders = loadWorkOrdersFn ? await loadWorkOrdersFn() : [];

      setCustomers(Array.isArray(allCustomers) ? allCustomers : []);
      setWorkOrders(Array.isArray(allWorkOrders) ? allWorkOrders : []);

      if (paramCustomerId) {
        setSelectedCustomerId(paramCustomerId);
      }

      const nextNumber = await getNextInvoiceNumber();
      setTitle(nextNumber);
    } catch (error) {
      console.error("Failed to load invoice create data:", error);
    } finally {
      setLoading(false);
    }
  }, [getNextInvoiceNumber, loadCustomersFn, loadWorkOrdersFn, paramCustomerId]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const selectedCustomer = useMemo(() => {
    return customers.find(
      (item: any) =>
        item?.id === selectedCustomerId ||
        item?.customerId === selectedCustomerId ||
        item?.customer_id === selectedCustomerId
    );
  }, [customers, selectedCustomerId]);

  const filteredWorkOrders = useMemo(() => {
    if (!selectedCustomerId) return [];

    return workOrders.filter((item: any) => {
      const itemCustomerId =
        item?.customerId || item?.customer_id || item?.linkedCustomerId;
      return itemCustomerId === selectedCustomerId;
    });
  }, [selectedCustomerId, workOrders]);

  const selectedWorkOrder = useMemo(() => {
    return filteredWorkOrders.find(
      (item: any) =>
        item?.id === selectedWorkOrderId ||
        item?.workOrderId === selectedWorkOrderId
    );
  }, [filteredWorkOrders, selectedWorkOrderId]);

  useEffect(() => {
    if (!selectedCustomerId) {
      setSelectedWorkOrderId("");
      return;
    }

    const stillValid = filteredWorkOrders.some(
      (item: any) =>
        item?.id === selectedWorkOrderId ||
        item?.workOrderId === selectedWorkOrderId
    );

    if (!stillValid) {
      setSelectedWorkOrderId("");
    }
  }, [filteredWorkOrders, selectedCustomerId, selectedWorkOrderId]);

  useEffect(() => {
    if (selectedWorkOrder) {
      const workOrderTotal = Number(
        selectedWorkOrder?.total ??
          selectedWorkOrder?.grandTotal ??
          selectedWorkOrder?.amount ??
          0
      );

      setAmount(String(workOrderTotal || 0));

      if (!description.trim()) {
        setDescription(
          selectedWorkOrder?.description ||
            selectedWorkOrder?.notes ||
            ""
        );
      }
    }
  }, [selectedWorkOrder]);

  const handleSave = useCallback(async () => {
    if (!createInvoiceFn) {
      Alert.alert(
        "Save Error",
        "No invoice create function was found in lib/invoices.ts"
      );
      return;
    }

    if (!selectedCustomerId) {
      Alert.alert("Missing Customer", "Please select a customer.");
      return;
    }

    setSaving(true);

    try {
      const numericAmount = Number(amount || 0);

      const payload: any = {
        customer_id: selectedCustomerId,
        customer_name: selectedCustomer?.name || paramCustomerName || "Customer",
        work_order_id: selectedWorkOrderId || "",
        title: title.trim() || "Invoice",
        description: description.trim(),
        invoice_number: title.trim() || undefined,
      };

      if (!selectedWorkOrderId) {
        payload.subtotal = numericAmount;
        payload.total = numericAmount;
        payload.approved_change_orders_total = 0;
        payload.line_items = numericAmount
          ? [
              {
                id: `manual-${Date.now()}`,
                type: "base",
                title: description.trim() || "Manual Invoice Item",
                description: description.trim(),
                amount: numericAmount,
              },
            ]
          : [];
      }

      await createInvoiceFn(payload);

      router.replace({
        pathname: "/(tabs)/invoices",
        params: {
          customerId: selectedCustomerId,
          customerName:
            selectedCustomer?.name || paramCustomerName || "Customer",
        },
      });
    } catch (error) {
      console.error("Failed to save invoice:", error);
      Alert.alert("Save Error", "Could not save invoice.");
    } finally {
      setSaving(false);
    }
  }, [
    amount,
    createInvoiceFn,
    description,
    paramCustomerName,
    router,
    selectedCustomer,
    selectedCustomerId,
    selectedWorkOrderId,
    title,
  ]);

  const goBack = useCallback(() => {
    if (selectedCustomerId) {
      router.push({
        pathname: "/customers/[id]",
        params: { id: selectedCustomerId },
      });
      return;
    }

    router.back();
  }, [router, selectedCustomerId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Loading invoice form...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const customerLabel =
    selectedCustomer?.name || paramCustomerName || "Select customer";

  const workOrderLabel = selectedWorkOrder
    ? selectedWorkOrder?.workOrderNumber ||
      selectedWorkOrder?.title ||
      selectedWorkOrder?.id
    : "Optional: link work order";

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity style={styles.backButton} onPress={goBack}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>New Invoice</Text>
        <Text style={styles.subtitle}>
          {selectedCustomerId
            ? "Customer was pre-selected from the customer record."
            : "Create a new invoice."}
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Linked Records</Text>

          <Text style={styles.label}>Customer</Text>
          <TouchableOpacity
            style={styles.selector}
            onPress={() => setCustomerPickerVisible(true)}
          >
            <Text style={styles.selectorText}>{customerLabel}</Text>
          </TouchableOpacity>

          <Text style={styles.label}>Work Order</Text>
          <TouchableOpacity
            style={styles.selector}
            onPress={() => {
              if (!selectedCustomerId) {
                Alert.alert(
                  "Select Customer First",
                  "Choose a customer before linking a work order."
                );
                return;
              }
              setWorkOrderPickerVisible(true);
            }}
          >
            <Text style={styles.selectorText}>{workOrderLabel}</Text>
          </TouchableOpacity>

          <Text style={styles.helperText}>
            Only work orders for the selected customer are shown.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Invoice Details</Text>

          <Text style={styles.label}>Title / Invoice Number</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Invoice"
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={description}
            onChangeText={setDescription}
            placeholder="Add invoice description"
            multiline
          />

          <Text style={styles.label}>Amount</Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            keyboardType="decimal-pad"
            editable={!selectedWorkOrderId}
          />

          <Text style={styles.helperText}>
            {selectedWorkOrderId
              ? "Amount is controlled by the linked work order and approved change orders."
              : "Enter an amount for a manual invoice."}
          </Text>

          <Text style={styles.totalPreview}>
            Invoice Total: ${money(amount)}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>
            {saving ? "Saving..." : "Save Invoice"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={customerPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCustomerPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Customer</Text>

            <ScrollView style={styles.modalScroll}>
              {customers.map((item: any) => {
                const itemId = item?.id || item?.customerId || item?.customer_id;
                const itemName = item?.name || "Customer";

                return (
                  <TouchableOpacity
                    key={String(itemId)}
                    style={styles.modalOption}
                    onPress={() => {
                      setSelectedCustomerId(String(itemId));
                      setSelectedWorkOrderId("");
                      setCustomerPickerVisible(false);
                    }}
                  >
                    <Text style={styles.modalOptionText}>{itemName}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setCustomerPickerVisible(false)}
            >
              <Text style={styles.modalCloseButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={workOrderPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setWorkOrderPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Work Order</Text>

            <ScrollView style={styles.modalScroll}>
              <TouchableOpacity
                style={styles.modalOption}
                onPress={() => {
                  setSelectedWorkOrderId("");
                  setWorkOrderPickerVisible(false);
                  setAmount("");
                }}
              >
                <Text style={styles.modalOptionText}>No linked work order</Text>
              </TouchableOpacity>

              {filteredWorkOrders.map((item: any) => {
                const itemId = item?.id || item?.workOrderId;
                const label =
                  item?.workOrderNumber || item?.title || item?.id || "Work Order";

                return (
                  <TouchableOpacity
                    key={String(itemId)}
                    style={styles.modalOption}
                    onPress={() => {
                      setSelectedWorkOrderId(String(itemId));
                      setWorkOrderPickerVisible(false);
                    }}
                  >
                    <Text style={styles.modalOptionText}>{label}</Text>
                  </TouchableOpacity>
                );
              })}

              {filteredWorkOrders.length === 0 ? (
                <View style={styles.emptyWorkOrders}>
                  <Text style={styles.emptyWorkOrdersText}>
                    No work orders found for this customer.
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setWorkOrderPickerVisible(false)}
            >
              <Text style={styles.modalCloseButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f6f7fb",
  },
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#475467",
  },
  backButton: {
    alignSelf: "flex-start",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d0d5dd",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#101828",
  },
  subtitle: {
    marginTop: 4,
    marginBottom: 16,
    fontSize: 14,
    color: "#475467",
  },
  section: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#101828",
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#344054",
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d0d5dd",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#101828",
  },
  textArea: {
    minHeight: 110,
    textAlignVertical: "top",
  },
  selector: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d0d5dd",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  selectorText: {
    fontSize: 15,
    color: "#101828",
  },
  helperText: {
    fontSize: 13,
    color: "#667085",
    marginTop: 8,
  },
  totalPreview: {
    marginTop: 14,
    fontSize: 16,
    fontWeight: "700",
    color: "#101828",
  },
  saveButton: {
    backgroundColor: "#111827",
    borderRadius: 12,
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(16,24,40,0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: "75%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#101828",
    marginBottom: 12,
  },
  modalScroll: {
    maxHeight: 420,
  },
  modalOption: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#eaecf0",
  },
  modalOptionText: {
    fontSize: 15,
    color: "#101828",
  },
  modalCloseButton: {
    marginTop: 12,
    backgroundColor: "#111827",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalCloseButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  emptyWorkOrders: {
    paddingVertical: 18,
  },
  emptyWorkOrdersText: {
    fontSize: 14,
    color: "#667085",
  },
});