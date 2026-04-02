import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

type Transaction = {
  id: string;
  date: string;
  amount: number;
  status: "succeeded" | "failed" | "pending";
  invoiceUrl: string;
};

type SubscriptionDetail = {
  id: string;
  companyName: string;
  plan: string;
  amount: number;
  currency: string;
  status: "active" | "trial" | "past_due" | "cancelled";
  billingCycle: "monthly" | "yearly";
  nextBillingDate: string;
  startDate: string;
  paymentMethod: {
    type: "card" | "bank";
    last4: string;
    brand: string;
  };
  billingAddress: {
    line1: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  ytdRevenue: number;
};

const InfoRow: React.FC<{ label: string; value: string; icon?: keyof typeof Feather.glyphMap }> = ({
  label,
  value,
  icon,
}) => (
  <View style={styles.infoRow}>
    <View style={styles.infoLabelContainer}>
      {icon && <Feather name={icon} size={16} color="#64748B" style={styles.infoIcon} />}
      <Text style={styles.infoLabel}>{label}</Text>
    </View>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

const TransactionItem: React.FC<{ item: Transaction }> = ({ item }) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "succeeded":
        return "#10B981";
      case "failed":
        return "#EF4444";
      case "pending":
        return "#F59E0B";
      default:
        return "#64748B";
    }
  };

  return (
    <View style={styles.transactionItem}>
      <View style={styles.transactionLeft}>
        <View style={[styles.statusDot, { backgroundColor: getStatusColor(item.status) }]} />
        <View style={styles.transactionInfo}>
          <Text style={styles.transactionId}>Invoice #{item.id}</Text>
          <Text style={styles.transactionDate}>{new Date(item.date).toLocaleDateString()}</Text>
        </View>
      </View>
      <Text style={styles.transactionAmount}>${item.amount.toFixed(2)}</Text>
    </View>
  );
};

export default function SubscriptionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  // Mock Data
  const subscription: SubscriptionDetail = {
    id: id || "1",
    companyName: "Acme Construction Corp",
    plan: "Professional",
    amount: 99,
    currency: "USD",
    status: "active",
    billingCycle: "monthly",
    nextBillingDate: "2024-03-15",
    startDate: "2023-01-15",
    paymentMethod: {
      type: "card",
      last4: "4242",
      brand: "Visa",
    },
    billingAddress: {
      line1: "123 Builder Lane",
      city: "Construction City",
      state: "CA",
      zip: "90210",
      country: "US",
    },
    ytdRevenue: 1188,
  };

  const transactions: Transaction[] = [
    { id: "INV-2024-001", date: "2024-02-15", amount: 99, status: "succeeded", invoiceUrl: "#" },
    { id: "INV-2024-002", date: "2024-01-15", amount: 99, status: "succeeded", invoiceUrl: "#" },
    { id: "INV-2023-012", date: "2023-12-15", amount: 99, status: "succeeded", invoiceUrl: "#" },
    { id: "INV-2023-011", date: "2023-11-15", amount: 99, status: "succeeded", invoiceUrl: "#" },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "#10B981";
      case "trial":
        return "#F59E0B";
      case "past_due":
        return "#EF4444";
      case "cancelled":
        return "#64748B";
      default:
        return "#64748B";
    }
  };

  const handleCancelSubscription = () => {
    Alert.alert(
      "Cancel Subscription",
      "Are you sure you want to cancel this subscription? Access will end at the current billing period.",
      [
        { text: "Keep Subscription", style: "cancel" },
        { text: "Cancel Subscription", style: "destructive", onPress: () => router.back() },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color="#0F172A" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>{subscription.companyName}</Text>
          <View style={[styles.statusBadge, { borderColor: getStatusColor(subscription.status) }]}>
            <View style={[styles.statusDot, { backgroundColor: getStatusColor(subscription.status) }]} />
            <Text style={[styles.statusText, { color: getStatusColor(subscription.status) }]}>
              {subscription.status.toUpperCase()}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.headerActionButton}>
          <Feather name="more-vertical" size={24} color="#0F172A" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Key Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { borderLeftColor: "#4F46E5" }]}>
            <Text style={styles.statValue}>${subscription.amount}</Text>
            <Text style={styles.statLabel}>Monthly</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: "#10B981" }]}>
            <Text style={styles.statValue}>${subscription.ytdRevenue}</Text>
            <Text style={styles.statLabel}>YTD Revenue</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: "#F59E0B" }]}>
            <Text style={styles.statValue}>
              {new Date(subscription.nextBillingDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </Text>
            <Text style={styles.statLabel}>Next Bill</Text>
          </View>
        </View>

        {/* Subscription Details */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Plan Details</Text>
            <TouchableOpacity>
              <Feather name="edit-2" size={18} color="#4F46E5" />
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            <InfoRow label="Plan Name" value={subscription.plan} icon="award" />
            <InfoRow label="Billing Cycle" value={subscription.billingCycle.charAt(0).toUpperCase() + subscription.billingCycle.slice(1)} icon="refresh-cw" />
            <InfoRow label="Started On" value={new Date(subscription.startDate).toLocaleDateString()} icon="calendar" />
            <InfoRow label="Next Billing" value={new Date(subscription.nextBillingDate).toLocaleDateString()} icon="clock" />
          </View>
        </View>

        {/* Payment Method */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Payment Method</Text>
            <TouchableOpacity>
              <Feather name="edit-2" size={18} color="#4F46E5" />
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            <View style={styles.paymentMethodRow}>
              <View style={styles.cardIconContainer}>
                <Feather name="credit-card" size={20} color="#0F172A" />
              </View>
              <View style={styles.paymentMethodInfo}>
                <Text style={styles.paymentMethodBrand}>{subscription.paymentMethod.brand} ending in {subscription.paymentMethod.last4}</Text>
                <Text style={styles.paymentMethodMeta}>Expires 12/2025</Text>
              </View>
              <Feather name="check-circle" size={20} color="#10B981" />
            </View>
          </View>
        </View>

        {/* Billing Address */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Billing Address</Text>
            <TouchableOpacity>
              <Feather name="edit-2" size={18} color="#4F46E5" />
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            <InfoRow label="Address" value={subscription.billingAddress.line1} icon="map-pin" />
            <InfoRow label="City" value={subscription.billingAddress.city} icon="map" />
            <InfoRow label="State/Zip" value={`${subscription.billingAddress.state}, ${subscription.billingAddress.zip}`} icon="map-pin" />
            <InfoRow label="Country" value={subscription.billingAddress.country} icon="globe" />
          </View>
        </View>

        {/* Billing History */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Billing History</Text>
            <TouchableOpacity>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            {transactions.map((txn) => (
              <TransactionItem key={txn.id} item={txn} />
            ))}
          </View>
        </View>

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          <View style={styles.card}>
            <TouchableOpacity style={styles.actionButton}>
              <Feather name="file-text" size={20} color="#0F172A" />
              <Text style={styles.actionButtonText}>Send Invoice</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Feather name="refresh-cw" size={20} color="#0F172A" />
              <Text style={styles.actionButtonText}>Retry Failed Payment</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danger Zone</Text>
          <View style={[styles.card, styles.dangerCard]}>
            <TouchableOpacity style={styles.dangerButton} onPress={handleCancelSubscription}>
              <Feather name="x-circle" size={20} color="#EF4444" />
              <Text style={styles.dangerButtonText}>Cancel Subscription</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
    backgroundColor: "#FFFFFF",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  headerActionButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4F46E5",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  infoLabelContainer: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 12,
  },
  infoIcon: {
    marginRight: 10,
    width: 20,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#64748B",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
    textAlign: "right",
  },
  paymentMethodRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  cardIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  paymentMethodInfo: {
    flex: 1,
  },
  paymentMethodBrand: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  paymentMethodMeta: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  transactionItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  transactionLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  transactionInfo: {
    marginLeft: 10,
  },
  transactionId: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
  },
  transactionDate: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  transactionAmount: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  actionButtonText: {
    marginLeft: 12,
    fontSize: 15,
    fontWeight: "600",
    color: "#0F172A",
  },
  dangerCard: {
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },
  dangerButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
  },
  dangerButtonText: {
    marginLeft: 12,
    fontSize: 15,
    fontWeight: "600",
    color: "#EF4444",
  },
});