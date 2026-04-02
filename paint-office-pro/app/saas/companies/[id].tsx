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

type CompanyDetail = {
  id: string;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  status: "active" | "trial" | "inactive" | "past_due";
  plan: string;
  createdAt: string;
  nextBillingDate: string;
  usersCount: number;
  projectsCount: number;
  storageUsed: string;
  lastActive: string;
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

const StatCard: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <View style={[styles.detailStatCard, { borderTopColor: color }]}>
    <Text style={styles.detailStatValue}>{value}</Text>
    <Text style={styles.detailStatLabel}>{label}</Text>
  </View>
);

export default function CompanyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  // Mock Data - In a real app, fetch this based on the ID
  const company: CompanyDetail = {
    id: id || "1",
    name: "Acme Construction Corp",
    ownerName: "John Doe",
    email: "john@acmeconstruction.com",
    phone: "+1 (555) 123-4567",
    address: "123 Builder Lane, Construction City, CA 90210",
    status: "active",
    plan: "Professional",
    createdAt: "2023-01-15",
    nextBillingDate: "2024-02-15",
    usersCount: 12,
    projectsCount: 45,
    storageUsed: "45.2 GB",
    lastActive: "2 hours ago",
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "#10B981";
      case "trial":
        return "#F59E0B";
      case "past_due":
        return "#EF4444";
      case "inactive":
        return "#64748B";
      default:
        return "#64748B";
    }
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete Company",
      "Are you sure you want to delete this company? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => router.back() },
      ]
    );
  };

  const handleSuspend = () => {
    Alert.alert(
      "Suspend Company",
      "Are you sure you want to suspend this company? Access will be revoked immediately.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Suspend", style: "destructive", onPress: () => router.back() },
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
          <Text style={styles.headerTitle}>{company.name}</Text>
          <View style={[styles.statusBadge, { borderColor: getStatusColor(company.status) }]}>
            <View style={[styles.statusDot, { backgroundColor: getStatusColor(company.status) }]} />
            <Text style={[styles.statusText, { color: getStatusColor(company.status) }]}>
              {company.status.toUpperCase()}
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
          <StatCard label="Users" value={company.usersCount.toString()} color="#4F46E5" />
          <StatCard label="Projects" value={company.projectsCount.toString()} color="#10B981" />
          <StatCard label="Storage" value={company.storageUsed} color="#F59E0B" />
        </View>

        {/* Company Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Company Information</Text>
            <TouchableOpacity>
              <Feather name="edit-2" size={18} color="#4F46E5" />
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            <InfoRow label="Company ID" value={`#${company.id}`} icon="hash" />
            <InfoRow label="Owner Name" value={company.ownerName} icon="user" />
            <InfoRow label="Email Address" value={company.email} icon="mail" />
            <InfoRow label="Phone Number" value={company.phone} icon="phone" />
            <InfoRow label="Address" value={company.address} icon="map-pin" />
            <InfoRow label="Member Since" value={new Date(company.createdAt).toLocaleDateString()} icon="calendar" />
            <InfoRow label="Last Active" value={company.lastActive} icon="clock" />
          </View>
        </View>

        {/* Subscription Details */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Subscription & Billing</Text>
            <TouchableOpacity>
              <Feather name="credit-card" size={18} color="#4F46E5" />
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            <InfoRow label="Current Plan" value={company.plan} icon="award" />
            <InfoRow label="Status" value={company.status.toUpperCase()} icon="check-circle" />
            <InfoRow label="Next Billing" value={new Date(company.nextBillingDate).toLocaleDateString()} icon="calendar" />
            <InfoRow label="Payment Method" value="Visa ending in 4242" icon="credit-card" />
          </View>
        </View>

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          <View style={styles.card}>
            <TouchableOpacity style={styles.actionButton}>
              <Feather name="mail" size={20} color="#0F172A" />
              <Text style={styles.actionButtonText}>Send Email Reminder</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Feather name="refresh-cw" size={20} color="#0F172A" />
              <Text style={styles.actionButtonText}>Sync Data</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Feather name="key" size={20} color="#0F172A" />
              <Text style={styles.actionButtonText}>Reset API Keys</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Danger Zone</Text>
          <View style={[styles.card, styles.dangerCard]}>
            <TouchableOpacity style={styles.dangerButton} onPress={handleSuspend}>
              <Feather name="pause-circle" size={20} color="#EF4444" />
              <Text style={styles.dangerButtonText}>Suspend Account</Text>
            </TouchableOpacity>
            <View style={styles.dangerDivider} />
            <TouchableOpacity style={styles.dangerButton} onPress={handleDelete}>
              <Feather name="trash-2" size={20} color="#EF4444" />
              <Text style={styles.dangerButtonText}>Delete Company</Text>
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
  detailStatCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderTopWidth: 4,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  detailStatValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  detailStatLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    textTransform: "uppercase",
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
  dangerDivider: {
    height: 1,
    backgroundColor: "#FECACA",
    marginVertical: 4,
  },
});