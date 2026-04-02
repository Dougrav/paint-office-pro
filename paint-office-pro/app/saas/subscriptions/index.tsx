import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { Feather } from "@expo/vector-icons";

type Subscription = {
  id: string;
  companyName: string;
  plan: string;
  amount: number;
  currency: string;
  status: "active" | "trial" | "past_due" | "cancelled";
  billingCycle: "monthly" | "yearly";
  nextBillingDate: string;
  startDate: string;
};

type StatCardProps = {
  label: string;
  value: string;
  icon: keyof typeof Feather.glyphMap;
  color: string;
};

const StatCard: React.FC<StatCardProps> = ({ label, value, icon, color }) => (
  <View style={[styles.statCard, { borderLeftColor: color }]}>
    <View style={[styles.iconWrapper, { backgroundColor: `${color}15` }]}>
      <Feather name={icon} size={20} color={color} />
    </View>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const SubscriptionCard: React.FC<{ item: Subscription; onPress: () => void }> = ({
  item,
  onPress,
}) => {
  const getStatusColor = (status?: string) => {
    switch (status?.toLowerCase()) {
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

  const statusColor = getStatusColor(item.status);
  const formattedAmount = `${item.currency === "USD" ? "$" : "€"}${item.amount}/${item.billingCycle === "monthly" ? "mo" : "yr"}`;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.cardHeader}>
        <View style={styles.headerContent}>
          <Text style={styles.companyName}>{item.companyName}</Text>
          <Text style={styles.planName}>
            {item.plan} • {item.billingCycle.charAt(0).toUpperCase() + item.billingCycle.slice(1)}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: `${statusColor}15`, borderColor: statusColor },
          ]}
        >
          <Text style={[styles.statusText, { color: statusColor }]}>
            {item.status.replace("_", " ").toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.priceRow}>
          <Text style={styles.priceAmount}>{formattedAmount}</Text>
          <Feather name="chevron-right" size={20} color="#CBD5E1" />
        </View>
        <View style={styles.detailRow}>
          <Feather name="calendar" size={14} color="#94A3B8" />
          <Text style={styles.detailText}>
            {item.status === "cancelled" ? "Ended" : "Renews"}:{" "}
            {new Date(item.nextBillingDate).toLocaleDateString()}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export default function SubscriptionsIndexScreen() {
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "past_due" | "cancelled">("all");

  // Mock Data
  const subscriptions: Subscription[] = [
    {
      id: "1",
      companyName: "Acme Construction Corp",
      plan: "Professional",
      amount: 99,
      currency: "USD",
      status: "active",
      billingCycle: "monthly",
      nextBillingDate: "2024-03-15",
      startDate: "2023-01-15",
    },
    {
      id: "2",
      companyName: "BuildRight Inc",
      plan: "Enterprise",
      amount: 299,
      currency: "USD",
      status: "active",
      billingCycle: "yearly",
      nextBillingDate: "2024-06-20",
      startDate: "2023-06-20",
    },
    {
      id: "3",
      companyName: "Smith & Sons Roofing",
      plan: "Starter",
      amount: 29,
      currency: "USD",
      status: "trial",
      billingCycle: "monthly",
      nextBillingDate: "2024-02-28",
      startDate: "2024-02-14",
    },
    {
      id: "4",
      companyName: "Elite Landscaping",
      plan: "Professional",
      amount: 99,
      currency: "USD",
      status: "past_due",
      billingCycle: "monthly",
      nextBillingDate: "2024-02-10",
      startDate: "2023-05-10",
    },
    {
      id: "5",
      companyName: "Urban Developers",
      plan: "Professional",
      amount: 99,
      currency: "USD",
      status: "cancelled",
      billingCycle: "monthly",
      nextBillingDate: "2024-01-15",
      startDate: "2022-10-15",
    },
  ];

  // Simulate loading
  React.useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);

  const filteredSubscriptions = subscriptions.filter((sub) => {
    const matchesSearch =
      sub.companyName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.plan?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesFilter =
      filter === "all" ||
      (filter === "active" && sub.status === "active") ||
      (filter === "past_due" && sub.status === "past_due") ||
      (filter === "cancelled" && sub.status === "cancelled");

    return matchesSearch && matchesFilter;
  });

  // Calculate stats
  const activeCount = subscriptions.filter((s) => s.status === "active").length;
  const mrr = subscriptions
    .filter((s) => s.status === "active")
    .reduce((acc, curr) => {
      const monthlyAmount = curr.billingCycle === "yearly" ? curr.amount / 12 : curr.amount;
      return acc + monthlyAmount;
    }, 0);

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
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Subscriptions</Text>
          <Text style={styles.headerSubtitle}>Track revenue and billing</Text>
        </View>
        <TouchableOpacity style={styles.addButton}>
          <Feather name="download" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Stats Row */}
        <View style={styles.statsRow}>
          <StatCard
            label="MRR"
            value={`$${Math.round(mrr).toLocaleString()}`}
            icon="dollar-sign"
            color="#10B981"
          />
          <StatCard
            label="Active"
            value={activeCount}
            icon="check-circle"
            color="#4F46E5"
          />
          <StatCard
            label="Past Due"
            value={subscriptions.filter((s) => s.status === "past_due").length}
            icon="alert-circle"
            color="#EF4444"
          />
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Feather name="search" size={18} color="#94A3B8" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search subscriptions..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Feather name="x" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterContainer}>
          {["all", "active", "past_due", "cancelled"].map((f) => (
            <TouchableOpacity
              key={f}
              style={[
                styles.filterTab,
                filter === f && styles.filterTabActive,
              ]}
              onPress={() => setFilter(f as typeof filter)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  filter === f && styles.filterTabTextActive,
                ]}
              >
                {f.charAt(0).toUpperCase() + f.slice(1).replace("_", " ")}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* List */}
        {filteredSubscriptions.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="credit-card" size={56} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No Subscriptions Found</Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery
                ? "Try adjusting your search terms"
                : "No subscriptions match the current filter"}
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {filteredSubscriptions.map((item) => (
              <SubscriptionCard
                key={item.id}
                item={item}
                onPress={() => {
                  console.log("Navigate to subscription:", item.id);
                }}
              />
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
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
  },
  headerSubtitle: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#0F172A",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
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
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#0F172A",
    padding: 0,
  },
  filterContainer: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 8,
  },
  filterTabActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  filterTabText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#64748B",
  },
  filterTabTextActive: {
    color: "#0F172A",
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
  headerContent: {
    flex: 1,
  },
  companyName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 4,
  },
  planName: {
    fontSize: 13,
    color: "#64748B",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  cardBody: {
    gap: 8,
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  priceAmount: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  detailText: {
    fontSize: 13,
    color: "#94A3B8",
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