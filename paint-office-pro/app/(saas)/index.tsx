import React, { useCallback, useMemo, useState } from "react";
import {
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather, AntDesign } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useAuthContext } from "@/contexts/AuthContext";

type SaasCounts = {
  totalCompanies: number;
  activeOwners: number;
  staffUsers: number;
  invitedUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  subscriptions: number;
  trials: number;
};

type MetricCardProps = {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  onPress?: () => void;
};

const DEFAULT_COUNTS: SaasCounts = {
  totalCompanies: 0,
  activeOwners: 0,
  staffUsers: 0,
  invitedUsers: 0,
  activeUsers: 0,
  inactiveUsers: 0,
  subscriptions: 0,
  trials: 0,
};

async function readJsonFromKeys(keys: string[]) {
  for (const key of keys) {
    try {
      const raw = await AsyncStorage.getItem(key);
      if (!raw) continue;
      return JSON.parse(raw);
    } catch {
      // ignore
    }
  }
  return null;
}

function asArray(value: any): any[] {
  return Array.isArray(value) ? value : [];
}

function MetricCard({ title, value, subtitle, icon, onPress }: MetricCardProps) {
  const Wrapper = onPress ? TouchableOpacity : View;

  return (
    <Wrapper
      {...(onPress ? { onPress, activeOpacity: 0.9 } : {})}
      style={styles.metricCard}
    >
      <View style={styles.metricHeader}>
        <View style={styles.metricIconWrap}>{icon}</View>
      </View>

      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricTitle}>{title}</Text>
      {subtitle ? <Text style={styles.metricSubtitle}>{subtitle}</Text> : null}
    </Wrapper>
  );
}

export default function SaasDashboardScreen() {
  const router = useRouter();
  const { signOut, user } = useAuthContext();

  const [refreshing, setRefreshing] = useState(false);
  const [counts, setCounts] = useState<SaasCounts>(DEFAULT_COUNTS);

  const loadDashboard = useCallback(async () => {
    setRefreshing(true);

    try {
      const [companiesRaw, usersRaw, subscriptionsRaw] = await Promise.all([
        readJsonFromKeys([
          "@paint_office_companies_v2",
          "@companies",
          "@app_companies",
        ]),
        readJsonFromKeys([
          "@paint_office_users_v2",
          "@users",
          "@app_users",
        ]),
        readJsonFromKeys([
          "@subscriptions",
          "@app_subscriptions",
          "@paint_office_subscriptions",
        ]),
      ]);

      const companies = asArray(companiesRaw);
      const users = asArray(usersRaw);
      const subscriptions = asArray(subscriptionsRaw);

      const activeOwners = users.filter(
        (item) => item?.role === "owner" && item?.status === "active"
      ).length;

      const staffUsers = users.filter(
        (item) =>
          item?.accountType === "staff" ||
          item?.role === "office" ||
          item?.role === "estimator" ||
          item?.role === "employee" ||
          item?.role === "subcontractor"
      ).length;

      const invitedUsers = users.filter((item) => item?.status === "invited").length;
      const activeUsers = users.filter((item) => item?.status === "active").length;
      const inactiveUsers = users.filter((item) => item?.status === "inactive").length;

      const trials = subscriptions.filter((item) => {
        const status = String(item?.status ?? item?.plan ?? "").toLowerCase();
        return status.includes("trial");
      }).length;

      setCounts({
        totalCompanies: companies.length,
        activeOwners,
        staffUsers,
        invitedUsers,
        activeUsers,
        inactiveUsers,
        subscriptions: subscriptions.length,
        trials,
      });
    } catch (error) {
      console.error("Error loading SaaS dashboard:", error);
      setCounts(DEFAULT_COUNTS);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const adminName = useMemo(() => {
    return user?.fullName || user?.name || "Platform Admin";
  }, [user?.fullName, user?.name]);

  const handleLogout = async () => {
    await signOut();
    router.replace("/login" as any);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />

      <View style={styles.topBand} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadDashboard} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroHeaderRow}>
            <View>
              <Text style={styles.greeting}>Hi, {adminName}!</Text>
              <Text style={styles.greetingSub}>
                This is your platform-level SaaS dashboard.
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.9}
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <AntDesign name="logout" size={18} color="#FFFFFF" />
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStatCard}>
              <Text style={styles.heroStatLabel}>Companies</Text>
              <Text style={styles.heroStatValue}>{counts.totalCompanies}</Text>
            </View>

            <View style={styles.heroStatCard}>
              <Text style={styles.heroStatLabel}>Active Users</Text>
              <Text style={styles.heroStatValue}>{counts.activeUsers}</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Platform Metrics</Text>
          <Text style={styles.sectionLink}>SaaS Admin</Text>
        </View>

        <View style={styles.grid}>
          <MetricCard
            title="Companies"
            value={counts.totalCompanies}
            subtitle="Total company accounts"
            icon={<Feather name="briefcase" size={22} color="#0F172A" />}
          />

          <MetricCard
            title="Owner Accounts"
            value={counts.activeOwners}
            subtitle="Active owner logins"
            icon={<Feather name="user-check" size={22} color="#0F172A" />}
          />

          <MetricCard
            title="Staff Users"
            value={counts.staffUsers}
            subtitle="Employees and subcontractors"
            icon={<Feather name="users" size={22} color="#0F172A" />}
          />

          <MetricCard
            title="Invited Users"
            value={counts.invitedUsers}
            subtitle="Pending activations"
            icon={<Feather name="mail" size={22} color="#0F172A" />}
          />

          <MetricCard
            title="Subscriptions"
            value={counts.subscriptions}
            subtitle="Tracked subscription records"
            icon={<Feather name="credit-card" size={22} color="#0F172A" />}
          />

          <MetricCard
            title="Trials"
            value={counts.trials}
            subtitle="Trial accounts"
            icon={<Feather name="clock" size={22} color="#0F172A" />}
          />

          <MetricCard
            title="Inactive Users"
            value={counts.inactiveUsers}
            subtitle="Disabled accounts"
            icon={<Feather name="user-x" size={22} color="#0F172A" />}
          />

          <MetricCard
            title="Usage Metrics"
            value="View"
            subtitle="Usage module next"
            icon={<Feather name="bar-chart-2" size={22} color="#0F172A" />}
          />
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Admin Actions</Text>
        </View>

        <View style={styles.managementRow}>
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.managementCard}
            onPress={() => router.push("/(saas)/companies" as any)}
          >
            <View style={styles.managementIconWrap}>
              <Feather name="briefcase" size={20} color="#0F172A" />
            </View>
            <View style={styles.managementTextWrap}>
              <Text style={styles.managementTitle}>Companies</Text>
              <Text style={styles.managementSubtitle}>
                Review company accounts and onboarding
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.managementCard}
            onPress={() => router.push("/(saas)/subscriptions" as any)}
          >
            <View style={styles.managementIconWrap}>
              <Feather name="credit-card" size={20} color="#0F172A" />
            </View>
            <View style={styles.managementTextWrap}>
              <Text style={styles.managementTitle}>Subscriptions</Text>
              <Text style={styles.managementSubtitle}>
                Track active, trial, and past-due accounts
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.managementCard}
            onPress={() => router.push("/(saas)/usage" as any)}
          >
            <View style={styles.managementIconWrap}>
              <Feather name="bar-chart-2" size={20} color="#0F172A" />
            </View>
            <View style={styles.managementTextWrap}>
              <Text style={styles.managementTitle}>Usage Metrics</Text>
              <Text style={styles.managementSubtitle}>
                Monitor platform activity and engagement
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        <View style={{ height: 50 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  topBand: {
    height: 64,
    width: "100%",
    backgroundColor: "#0F172A",
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    marginTop: -20,
  },
  heroCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 18,
    marginBottom: 18,
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  heroHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  greeting: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
    color: "#0F172A",
  },
  greetingSub: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: "#64748B",
    fontWeight: "500",
    maxWidth: 240,
  },
  logoutButton: {
    minHeight: 42,
    borderRadius: 14,
    backgroundColor: "#0F172A",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
  heroStatsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 18,
  },
  heroStatCard: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  heroStatLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  heroStatValue: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
  },
  sectionHeaderRow: {
    marginBottom: 12,
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  metricCard: {
    width: "48.2%",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    minHeight: 156,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
    borderWidth: 1,
    borderColor: "#EEF2F7",
  },
  metricHeader: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metricIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  metricValue: {
    marginTop: 18,
    fontSize: 30,
    fontWeight: "800",
    color: "#0F172A",
  },
  metricTitle: {
    marginTop: 10,
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  metricSubtitle: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
    color: "#64748B",
    fontWeight: "500",
  },
  managementRow: {
    gap: 12,
  },
  managementCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EEF2F7",
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  managementIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  managementTextWrap: {
    flex: 1,
  },
  managementTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  managementSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#64748B",
    fontWeight: "500",
  },
});