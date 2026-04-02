import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";

import {
  deleteCustomer,
  getCustomerBillingAddress,
  getCustomerById,
  getCustomerDefaultEmailLine,
  getCustomerDefaultPhoneLine,
  getCustomerServiceAddresses,
  type Customer,
  type CustomerAddress,
  type CustomerEmail,
  type CustomerPhone,
} from "@/lib/customers";

function formatAddress(address?: CustomerAddress | null): string {
  if (!address) return "-";

  const parts = [
    address.street1?.trim(),
    address.street2?.trim(),
    [address.city?.trim(), address.state?.trim()].filter(Boolean).join(", "),
    address.zip?.trim(),
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(", ") : "-";
}

function getAllPhones(customer?: Customer | null): CustomerPhone[] {
  if (!customer || !Array.isArray(customer.phones)) return [];
  return customer.phones.filter((phone) => String(phone?.number || "").trim());
}

function getAllEmails(customer?: Customer | null): CustomerEmail[] {
  if (!customer || !Array.isArray(customer.emails)) return [];
  return customer.emails.filter((email) => String(email?.email || "").trim());
}

export default function CustomerDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();

  const customerId = useMemo(() => {
    const raw = params?.id;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params?.id]);

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadCustomer = useCallback(async () => {
    try {
      if (!customerId) {
        setCustomer(null);
        return;
      }

      const found = await getCustomerById(customerId);
      setCustomer(found || null);
    } catch (error) {
      console.error("Failed to load customer:", error);
      setCustomer(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  useFocusEffect(
    useCallback(() => {
      loadCustomer();
    }, [loadCustomer])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadCustomer();
  }, [loadCustomer]);

  const handleDelete = useCallback(() => {
    if (!customer) return;

    Alert.alert(
      "Delete Customer?",
      `You are about to delete ${customer.name || "this customer"}. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          style: "destructive",
          onPress: () => {
            Alert.alert(
              "Final Confirmation",
              `Delete ${customer.name || "this customer"} permanently?`,
              [
                { text: "No", style: "cancel" },
                {
                  text: "Yes, Delete",
                  style: "destructive",
                  onPress: async () => {
                    try {
                      const deleted = await deleteCustomer(customer.id);
                      if (!deleted) {
                        Alert.alert("Error", "Could not delete customer.");
                        return;
                      }
                      router.replace("/(tabs)/customers");
                    } catch (error) {
                      console.error("Failed to delete customer:", error);
                      Alert.alert("Error", "Could not delete customer.");
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  }, [customer, router]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Loading customer...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!customer) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <Text style={styles.notFoundTitle}>Customer not found</Text>
          <Text style={styles.notFoundText}>
            This customer record could not be loaded.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.replace("/(tabs)/customers")}
          >
            <Text style={styles.primaryButtonText}>Back to Customers</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const customerName = customer.name || "Customer";
  const phones = getAllPhones(customer);
  const emails = getAllEmails(customer);
  const billingAddress = getCustomerBillingAddress(customer);
  const serviceAddresses = getCustomerServiceAddresses(customer);

  const primaryEmail = getCustomerDefaultEmailLine(customer);
  const primaryPhone = getCustomerDefaultPhoneLine(customer);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.push("/(tabs)/customers")}
        >
          <Text style={styles.backButtonText}>Back to Customers</Text>
        </TouchableOpacity>

        <View style={styles.headerCard}>
          <Text style={styles.customerName}>{customerName}</Text>

          {!!primaryEmail ? (
            <Text style={styles.headerSubtext}>{primaryEmail}</Text>
          ) : null}

          {!!primaryPhone ? (
            <Text style={styles.headerSubtext}>{primaryPhone}</Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() =>
              router.push({
                pathname: "/customers/edit",
                params: { id: customer.id },
              })
            }
          >
            <Text style={styles.primaryButtonText}>Edit Customer</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() =>
              router.push({
                pathname: "/(tabs)/estimates",
                params: {
                  customerId: customer.id,
                  customerName,
                },
              })
            }
          >
            <Text style={styles.secondaryButtonText}>View Estimates</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() =>
              router.push({
                pathname: "/(tabs)/work-orders",
                params: {
                  customerId: customer.id,
                  customerName,
                },
              })
            }
          >
            <Text style={styles.secondaryButtonText}>View Work Orders</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() =>
              router.push({
                pathname: "/(tabs)/invoices",
                params: {
                  customerId: customer.id,
                  customerName,
                },
              })
            }
          >
            <Text style={styles.secondaryButtonText}>View Invoices</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer Details</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Name</Text>
            <Text style={styles.infoValue}>{customer.name || "-"}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Phone Numbers</Text>
            {phones.length > 0 ? (
              phones.map((item) => (
                <Text key={item.id} style={styles.infoValue}>
                  {item.label ? `${item.label}: ${item.number}` : item.number}
                  {item.isDefault ? " (default)" : ""}
                </Text>
              ))
            ) : (
              <Text style={styles.infoValue}>-</Text>
            )}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email Addresses</Text>
            {emails.length > 0 ? (
              emails.map((item) => (
                <Text key={item.id} style={styles.infoValue}>
                  {item.label ? `${item.label}: ${item.email}` : item.email}
                  {item.isDefault ? " (default)" : ""}
                </Text>
              ))
            ) : (
              <Text style={styles.infoValue}>-</Text>
            )}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Billing Address</Text>
            <Text style={styles.infoValue}>{formatAddress(billingAddress)}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Service Addresses</Text>
            {serviceAddresses.length > 0 ? (
              serviceAddresses.map((address, index) => (
                <Text key={address.id || `${index}`} style={styles.infoValue}>
                  {serviceAddresses.length > 1
                    ? `${address.label || `Service Address ${index + 1}`}: ${formatAddress(address)}`
                    : formatAddress(address)}
                </Text>
              ))
            ) : (
              <Text style={styles.infoValue}>-</Text>
            )}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Notes</Text>
            <Text style={styles.infoValue}>{customer.notes || "-"}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Created</Text>
            <Text style={styles.infoValue}>
              {customer.created_at
                ? new Date(customer.created_at).toLocaleString()
                : "-"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Last Updated</Text>
            <Text style={styles.infoValue}>
              {customer.updated_at
                ? new Date(customer.updated_at).toLocaleString()
                : "-"}
            </Text>
          </View>
        </View>

        <View style={styles.dangerSection}>
          <Text style={styles.dangerTitle}>Danger Zone</Text>
          <Text style={styles.dangerText}>
            Delete should only be used when you are sure you want to permanently
            remove this customer.
          </Text>

          <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
            <Text style={styles.deleteButtonText}>Delete Customer</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#475467",
  },
  notFoundTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#101828",
    marginBottom: 8,
  },
  notFoundText: {
    fontSize: 15,
    color: "#475467",
    textAlign: "center",
    marginBottom: 20,
  },
  backButton: {
    alignSelf: "flex-start",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#d0d5dd",
  },
  backButtonText: {
    color: "#111827",
    fontSize: 14,
    fontWeight: "700",
  },
  headerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  customerName: {
    fontSize: 24,
    fontWeight: "800",
    color: "#101828",
    marginBottom: 6,
  },
  headerSubtext: {
    fontSize: 14,
    color: "#475467",
    marginTop: 2,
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
  primaryButton: {
    backgroundColor: "#111827",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  secondaryButton: {
    backgroundColor: "#f9fafb",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#d0d5dd",
  },
  secondaryButtonText: {
    color: "#111827",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  infoRow: {
    marginBottom: 14,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#344054",
    marginBottom: 4,
    textTransform: "uppercase",
  },
  infoValue: {
    fontSize: 15,
    color: "#101828",
    lineHeight: 22,
    marginBottom: 2,
  },
  dangerSection: {
    backgroundColor: "#fff7f7",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#fda29b",
  },
  dangerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#b42318",
    marginBottom: 8,
  },
  dangerText: {
    fontSize: 14,
    color: "#7a271a",
    lineHeight: 20,
    marginBottom: 14,
  },
  deleteButton: {
    backgroundColor: "#fee4e2",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#f97066",
  },
  deleteButtonText: {
    color: "#b42318",
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
  },
});