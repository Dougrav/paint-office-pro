import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Subscription = {
  id: string;
  companyId?: string;
  companyName?: string;
  plan?: string;
  status?: "active" | "trial" | "past_due" | "cancelled" | "inactive";
  amount?: number;
  currency?: string;
  nextBillingDate?: string;
  createdAt?: string;
};

type StatCardProps = {
  label: string;
  value: number;
  color: string;
};

const StatCard: React.FC<StatCardProps> = ({ label, value, color }) => (
  <View style={[styles.statCard, { borderLeftColor: color }]}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const SubscriptionCard: React.FC<{ item: Subscription }> = ({ item }) => {
  const getStatusColor = (status?: string) => {
    switch (status?.toLowerCase()) {
      case "active":
        return "#10B981"; // Green
      case "trial":
        return "#F59E0B"; // Amber
      case "past_due":
        return "#EF4444"; // Red
      case "cancelled":
        return "#64748B"; // Slate
      case "inactive":
        return "#94A3B8"; // Light Slate
      default:
        return "#64748B";
    }
  };

  const statusColor = getStatusColor(item.status);
  const formattedAmount = item.amount
    ? `${item.currency || "$"}${item.amount.toLocaleString()}`
    : "N/A";

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.companyInfo}>
          <Text style={styles.companyName}>
            {item.companyName || "Unknown Company"}
          </Text>
          <Text style={styles.planName}>{item.plan || "Unknown Plan"}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: `${statusColor}15`, borderColor: statusColor },
          ]}
        >
          <Text style={[styles.statusText, { color: statusColor }]}>
            {item.status ? item.status.replace("_", " ").toUpperCase() : "UNKNOWN"}
          </Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.detailRow}>
          <Feather name="dollar-sign" size={14} color="#64748B" />
          <Text style={styles.detailText}>
            {formattedAmount} / month
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Feather name="calendar" size={14} color="#64748B" />
          <Text style={styles.detailText}>
            Next Billing:{" "}
            {item.nextBillingDate
              ? new Date(item.nextBillingDate).toLocaleDateString()
              : "N/A"}
          </Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.dateText}>
          Sub ID: {item.id?.slice(0, 8).toUpperCase()}...
        </Text>
        <TouchableOpacity style={styles.actionButton}>
          <Feather name="more-horizontal" size={20} color="#94A3B8" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default function SubscriptionsScreen() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSubscriptions = useCallback(async () => {
    try {
      const keys = [
        "@subscriptions",
        "@app_subscriptions",
        "@paint_office_subscriptions",
      ];

      for (const key of keys) {
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
          const data = JSON.parse(raw);
          const subsArray = Array.isArray(data) ? data : [];
          setSubscriptions(subsArray);
          break;
        }
      }
    } catch (error) {
      console.error("Error loading subscriptions:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadSubscriptions();
  }, [loadSubscriptions]);

  const activeCount = subscriptions.filter((s) => s.status === "active").length;
  const trialCount = subscriptions.filter((s) => s.status === "trial").length;
  const pastDueCount = subscriptions.filter((s) => s.status === "past_due").length;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0F172A" />
        <Text style={styles.loadingText}>Loading subscriptions...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Stats Row */}
        <View style={styles.statsRow}>
          <StatCard label="Total" value={subscriptions.length} color="#0F172A" />
          <StatCard label="Active" value={activeCount} color="#10B981" />
          <StatCard label="Trial" value={trialCount} color="#F59E0B" />
          <StatCard label="Past Due" value={pastDueCount} color="#EF4444" />
        </View>

        {/* Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>All Subscriptions</Text>
          <TouchableOpacity style={styles.filterButton}>
            <Feather name="filter" size={16} color="#0F172A" />
            <Text style={styles.filterButtonText}>Filter</Text>
          </TouchableOpacity>
        </View>

        {/* List */}
        {subscriptions.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="credit-card" size={48} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No Subscriptions Found</Text>
            <Text style={styles.emptySubtitle}>
              Subscription records will appear here
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {subscriptions.map((item) => (
              <SubscriptionCard key={item.id} item={item} />
            ))}
          </View>
        )}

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
  loadingContainer: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#64748B",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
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
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    marginTop: 4,
    textTransform: "uppercase",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
  },
  filterButton: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  filterButtonText: {
    color: "#0F172A",
    fontWeight: "700",
    fontSize: 14,
  },
  listContainer: {
    gap: 12,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  companyInfo: {
    flex: 1,
    marginRight: 12,
  },
  companyName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
  },
  planName: {
    fontSize: 14,
    color: "#64748B",
    fontWeight: "500",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  cardBody: {
    gap: 8,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: "#475569",
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  dateText: {
    fontSize: 12,
    color: "#94A3B8",
  },
  actionButton: {
    padding: 4,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 8,
    textAlign: "center",
  },
});