import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { getCompanyById, updateCompany, type Company } from "@/lib/companies";
import { loadCompanyBranding, type CompanyBranding } from "@/lib/company";

type CompanyStatCardProps = {
  title: string;
  value: string;
  subtitle?: string;
};

function CompanyStatCard({ title, value, subtitle }: CompanyStatCardProps) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
      {subtitle ? <Text style={styles.statSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export default function CompanyDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();

  const companyId = useMemo(() => {
    if (Array.isArray(params.id)) return params.id[0] || "";
    return params.id || "";
  }, [params.id]);

  const [company, setCompany] = useState<Company | null>(null);
  const [branding, setBranding] = useState<CompanyBranding | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadPage = useCallback(async () => {
    if (!companyId) {
      setCompany(null);
      setBranding(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const [companyRecord, brandingRecord] = await Promise.all([
        getCompanyById(companyId),
        loadCompanyBranding(companyId),
      ]);

      setCompany(companyRecord);
      setBranding(brandingRecord);
    } catch (error) {
      console.error("Load company detail failed:", error);
      setCompany(null);
      setBranding(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadPage();
    }, [loadPage])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPage();
  };

  const toggleActive = async () => {
    if (!company) return;

    try {
      const updated = await updateCompany(company.id, {
        is_active: !company.is_active,
      });

      if (updated) {
        setCompany(updated);
      }
    } catch (error) {
      console.error("Toggle active failed:", error);
      Alert.alert("Error", "Failed to update company status.");
    }
  };

  const toggleOnboarding = async () => {
    if (!company) return;

    try {
      const updated = await updateCompany(company.id, {
        onboarding_completed: !company.onboarding_completed,
      });

      if (updated) {
        setCompany(updated);
      }
    } catch (error) {
      console.error("Toggle onboarding failed:", error);
      Alert.alert("Error", "Failed to update onboarding status.");
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#0F172A" />
          <Text style={styles.loadingText}>Loading company...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!company) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>Company not found</Text>
          <Text style={styles.emptySubtitle}>
            The company record could not be loaded.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => router.back()}
            activeOpacity={0.9}
          >
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const primaryColor = branding?.primaryColor || "#2563EB";
  const secondaryColor = branding?.secondaryColor || "#0F172A";
  const statusText = company.is_active ? "Active" : "Inactive";
  const onboardingText = company.onboarding_completed ? "Complete" : "Pending";

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.9}
        >
          <Feather name="arrow-left" size={18} color="#0F172A" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.heroCard}>
          <View
            style={[
              styles.colorBar,
              { backgroundColor: primaryColor || "#2563EB" },
            ]}
          />

          <Text style={styles.companyName}>
            {company.name || branding?.companyName || "Company"}
          </Text>

          <Text style={styles.companySub}>
            {company.owner_name || branding?.ownerName || "No owner assigned"}
          </Text>

          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
                company.is_active ? styles.badgeGreen : styles.badgeGray,
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  company.is_active
                    ? styles.badgeTextGreen
                    : styles.badgeTextGray,
                ]}
              >
                {statusText}
              </Text>
            </View>

            <View
              style={[
                styles.badge,
                company.onboarding_completed
                  ? styles.badgeBlue
                  : styles.badgeOrange,
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  company.onboarding_completed
                    ? styles.badgeTextBlue
                    : styles.badgeTextOrange,
                ]}
              >
                Onboarding: {onboardingText}
              </Text>
            </View>
          </View>

          <View style={styles.heroMeta}>
            <Text style={styles.heroMetaText}>
              Created: {company.created_at ? new Date(company.created_at).toLocaleDateString() : "-"}
            </Text>
            <Text style={styles.heroMetaText}>
              Updated: {company.updated_at ? new Date(company.updated_at).toLocaleDateString() : "-"}
            </Text>
          </View>
        </View>

        <View style={styles.statGrid}>
          <CompanyStatCard
            title="Primary Color"
            value={primaryColor}
            subtitle="Loaded from branding"
          />
          <CompanyStatCard
            title="Secondary Color"
            value={secondaryColor}
            subtitle="Loaded from branding"
          />
          <CompanyStatCard
            title="Email"
            value={company.owner_email || branding?.email || "Not set"}
            subtitle="Owner / branding email"
          />
          <CompanyStatCard
            title="Phone"
            value={company.phone || branding?.phone || "Not set"}
            subtitle="Company contact"
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Company Info</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Company Name</Text>
            <Text style={styles.infoValue}>
              {company.name || branding?.companyName || "-"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Owner Name</Text>
            <Text style={styles.infoValue}>
              {company.owner_name || branding?.ownerName || "-"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Owner Email</Text>
            <Text style={styles.infoValue}>
              {company.owner_email || branding?.email || "-"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>
              {company.phone || branding?.phone || "-"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Website</Text>
            <Text style={styles.infoValue}>{branding?.website || "-"}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Billing Address</Text>
            <Text style={styles.infoValue}>
              {[
                branding?.billingAddress1,
                branding?.billingAddress2,
                branding?.billingCity,
                branding?.billingState,
                branding?.billingZip,
              ]
                .filter(Boolean)
                .join(", ") || "-"}
            </Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Branding</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Brand Name</Text>
            <Text style={styles.infoValue}>{branding?.companyName || "-"}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Legal Business Name</Text>
            <Text style={styles.infoValue}>
              {branding?.legalBusinessName || "-"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Logo</Text>
            <Text style={styles.infoValue}>
              {branding?.logoUri ? "Logo uploaded" : "No logo"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Estimate Notes</Text>
            <Text style={styles.infoValue}>
              {branding?.estimateNotes || "-"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Invoice Notes</Text>
            <Text style={styles.infoValue}>
              {branding?.invoiceNotes || "-"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Payment Instructions</Text>
            <Text style={styles.infoValue}>
              {branding?.paymentInstructions || "-"}
            </Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Admin Actions</Text>

          <TouchableOpacity
            style={styles.actionButtonDark}
            onPress={toggleActive}
            activeOpacity={0.9}
          >
            <Text style={styles.actionButtonDarkText}>
              Mark as {company.is_active ? "Inactive" : "Active"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButtonLight}
            onPress={toggleOnboarding}
            activeOpacity={0.9}
          >
            <Text style={styles.actionButtonLightText}>
              Mark Onboarding {company.onboarding_completed ? "Pending" : "Complete"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Next Pages To Build</Text>

          <View style={styles.todoRow}>
            <Feather name="credit-card" size={18} color="#0F172A" />
            <Text style={styles.todoText}>Company subscription detail</Text>
          </View>

          <View style={styles.todoRow}>
            <Feather name="bar-chart-2" size={18} color="#0F172A" />
            <Text style={styles.todoText}>Company usage metrics</Text>
          </View>

          <View style={styles.todoRow}>
            <Feather name="users" size={18} color="#0F172A" />
            <Text style={styles.todoText}>Linked users for this company</Text>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: "#64748B",
    fontSize: 14,
    fontWeight: "600",
  },
  emptyWrap: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "center",
  },
  emptySubtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: "#64748B",
    textAlign: "center",
    marginBottom: 20,
  },
  backButton: {
    minHeight: 42,
    alignSelf: "flex-start",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  backButtonText: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "800",
  },
  heroCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 16,
  },
  colorBar: {
    height: 8,
    borderRadius: 999,
    marginBottom: 14,
  },
  companyName: {
    fontSize: 26,
    fontWeight: "800",
    color: "#0F172A",
  },
  companySub: {
    marginTop: 6,
    fontSize: 15,
    color: "#64748B",
    fontWeight: "600",
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  badgeGreen: {
    backgroundColor: "#DCFCE7",
  },
  badgeGray: {
    backgroundColor: "#E2E8F0",
  },
  badgeBlue: {
    backgroundColor: "#DBEAFE",
  },
  badgeOrange: {
    backgroundColor: "#FFEDD5",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "800",
  },
  badgeTextGreen: {
    color: "#166534",
  },
  badgeTextGray: {
    color: "#334155",
  },
  badgeTextBlue: {
    color: "#1D4ED8",
  },
  badgeTextOrange: {
    color: "#C2410C",
  },
  heroMeta: {
    marginTop: 14,
    gap: 4,
  },
  heroMetaText: {
    color: "#64748B",
    fontSize: 13,
    fontWeight: "600",
  },
  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  statCard: {
    width: "48.2%",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  statTitle: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "800",
    color: "#334155",
  },
  statSubtitle: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 18,
    color: "#64748B",
    fontWeight: "500",
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 12,
  },
  infoRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 15,
    lineHeight: 22,
    color: "#0F172A",
    fontWeight: "600",
  },
  actionButtonDark: {
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  actionButtonDarkText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  actionButtonLight: {
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  actionButtonLightText: {
    color: "#0F172A",
    fontSize: 15,
    fontWeight: "800",
  },
  todoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  todoText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#0F172A",
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});