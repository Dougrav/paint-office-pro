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
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Company = {
  id: string;
  name: string;
  ownerName?: string;
  email?: string;
  status?: "active" | "trial" | "inactive" | "past_due";
  plan?: string;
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

const CompanyCard: React.FC<{ item: Company; onPress: () => void }> = ({
  item,
  onPress,
}) => {
  const getStatusColor = (status?: string) => {
    switch (status?.toLowerCase()) {
      case "active":
        return "#10B981"; // Green
      case "trial":
        return "#F59E0B"; // Amber
      case "past_due":
        return "#EF4444"; // Red
      case "inactive":
        return "#64748B"; // Slate
      default:
        return "#64748B";
    }
  };

  const statusColor = getStatusColor(item.status);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.cardHeader}>
        <View style={styles.companyInfo}>
          <Text style={styles.companyName}>{item.name || "Unknown Company"}</Text>
          <Text style={styles.ownerName}>
            {item.ownerName ? `Owner: ${item.ownerName}` : "No owner assigned"}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: `${statusColor}15`, borderColor: statusColor },
          ]}
        >
          <Text style={[styles.statusText, { color: statusColor }]}>
            {item.status ? item.status.toUpperCase() : "UNKNOWN"}
          </Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.detailRow}>
          <Feather name="mail" size={14} color="#64748B" />
          <Text style={styles.detailText}>{item.email || "No email"}</Text>
        </View>
        <View style={styles.detailRow}>
          <Feather name="credit-card" size={14} color="#64748B" />
          <Text style={styles.detailText}>
            {item.plan || "Free Plan"}
          </Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.dateText}>
          Created: {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "N/A"}
        </Text>
        <Feather name="chevron-right" size={20} color="#CBD5E1" />
      </View>
    </TouchableOpacity>
  );
};

export default function CompaniesScreen() {
  const router = useRouter();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadCompanies = useCallback(async () => {
    try {
      const keys = [
        "@paint_office_companies_v2",
        "@companies",
        "@app_companies",
      ];
      
      for (const key of keys) {
        const raw = await AsyncStorage.getItem(key);
        if (raw) {
          const data = JSON.parse(raw);
          const companiesArray = Array.isArray(data) ? data : [];
          setCompanies(companiesArray);
          break;
        }
      }
    } catch (error) {
      console.error("Error loading companies:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // React.useEffect(() => {
  //   loadCompanies();
  // }, [loadCompanies]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadCompanies();
  }, [loadCompanies]);

  const activeCount = companies.filter((c) => c.status === "active").length;
  const trialCount = companies.filter((c) => c.status === "trial").length;
  const inactiveCount = companies.filter(
    (c) => c.status === "inactive" || c.status === "past_due"
  ).length;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0F172A" />
        <Text style={styles.loadingText}>Loading companies...</Text>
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
          <StatCard label="Total" value={companies.length} color="#0F172A" />
          <StatCard label="Active" value={activeCount} color="#10B981" />
          <StatCard label="Trial" value={trialCount} color="#F59E0B" />
          <StatCard label="Inactive" value={inactiveCount} color="#EF4444" />
        </View>

        {/* Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>All Companies</Text>
          <TouchableOpacity style={styles.addButton}>
            <Feather name="plus" size={18} color="#FFFFFF" />
            <Text style={styles.addButtonText}>Add Company</Text>
          </TouchableOpacity>
        </View>

        {/* List */}
        {companies.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="briefcase" size={48} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No Companies Found</Text>
            <Text style={styles.emptySubtitle}>
              Get started by creating a new company account
            </Text>
          </View>
        ) : (
          <View style={styles.listContainer}>
            {companies.map((item) => (
              <CompanyCard
                key={item.id}
                item={item}
                onPress={() => {
                  // Navigate to company detail (not implemented yet)
                  console.log("Navigate to company:", item.id);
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
  addButton: {
    backgroundColor: "#0F172A",
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  addButtonText: {
    color: "#FFFFFF",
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
  ownerName: {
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