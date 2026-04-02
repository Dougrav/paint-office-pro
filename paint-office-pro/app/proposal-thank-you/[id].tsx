import React, { useEffect, useMemo, useState } from "react";
import { View, Text, ActivityIndicator, ScrollView, Image } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  getEstimateById,
  getEstimateTotal,
  type Estimate,
} from "@/lib/estimates";
import { loadCustomers, type Customer } from "@/lib/customers";
import { loadProposalSettings } from "@/lib/proposalSettings";
import {
  loadCompanyBranding,
  type CompanyBranding,
} from "@/lib/company";

type ProposalSettings = {
  thankYouHeading: string;
  thankYouBody: string;
  thankYouFollowUp: string;
};

const defaultSettings: ProposalSettings = {
  thankYouHeading: "Thank You",
  thankYouBody: "Thank you for accepting the {packageName} package.",
  thankYouFollowUp:
    "A member of our team will contact you soon to schedule your project.",
};

const defaultBranding: CompanyBranding = {
  company_id: "default-company",
  companyName: "Paint Office Pro",
  legalBusinessName: "",
  ownerName: "",
  email: "",
  phone: "",
  website: "",
  billingAddress1: "",
  billingAddress2: "",
  billingCity: "",
  billingState: "",
  billingZip: "",
  logoUri: "",
  primaryColor: "#2563EB",
  secondaryColor: "#0F172A",
  accentColor: "#E5E7EB",
  estimateNotes: "",
  invoiceNotes: "",
  paymentInstructions: "",
  created_at: "",
  updated_at: "",
};

function getBrandValue(value?: string, fallback = "") {
  return String(value || fallback).trim();
}

function formatBrandAddress(branding: CompanyBranding) {
  const line1 = getBrandValue(branding.billingAddress1);
  const line2 = getBrandValue(branding.billingAddress2);
  const city = getBrandValue(branding.billingCity);
  const state = getBrandValue(branding.billingState);
  const zip = getBrandValue(branding.billingZip);
  const cityStateZip = [city, state, zip].filter(Boolean).join(" ").trim();
  return [line1, line2, cityStateZip].filter(Boolean).join("\n");
}

export default function ProposalThankYouScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [settings, setSettings] = useState<ProposalSettings>(defaultSettings);
  const [branding, setBranding] = useState<CompanyBranding>(defaultBranding);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPage();
  }, [id]);

  const loadPage = async () => {
    try {
      setLoading(true);

      const [foundEstimate, allCustomers, loadedBranding] = await Promise.all([
        getEstimateById(String(id || "")),
        loadCustomers(),
        loadCompanyBranding().catch(() => defaultBranding),
      ]);

      setBranding(loadedBranding || defaultBranding);

      let loadedSettings: ProposalSettings = defaultSettings;

      try {
        const settingsResult = await loadProposalSettings();
        if (settingsResult) {
          loadedSettings = {
            thankYouHeading:
              settingsResult.thankYouHeading || defaultSettings.thankYouHeading,
            thankYouBody:
              settingsResult.thankYouBody || defaultSettings.thankYouBody,
            thankYouFollowUp:
              settingsResult.thankYouFollowUp ||
              defaultSettings.thankYouFollowUp,
          };
        }
      } catch (settingsError) {
        console.error("Error loading proposal settings:", settingsError);
      }

      setSettings(loadedSettings);

      if (!foundEstimate) {
        setEstimate(null);
        setCustomer(null);
        return;
      }

      setEstimate(foundEstimate);

      const foundCustomer =
        allCustomers.find((c) => c.id === foundEstimate.customer_id) || null;
      setCustomer(foundCustomer);
    } catch (error) {
      console.error("Error loading thank you page:", error);
      setEstimate(null);
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  };

  const packageName = useMemo(() => {
    if (!estimate?.selected_package) return "selected";
    if (estimate.selected_package === "package1") return "Basic";
    if (estimate.selected_package === "package2") return "Standard";
    if (estimate.selected_package === "package3") return "Premium";
    return estimate.selected_package;
  }, [estimate]);

  const proposalTotal = useMemo(() => {
    if (!estimate) return "$0.00";

    if (
      estimate.estimate_type === "package" &&
      estimate.package_totals &&
      estimate.selected_package
    ) {
      return estimate.package_totals[estimate.selected_package];
    }

    return getEstimateTotal(estimate);
  }, [estimate]);

  const replaceTokens = (text: string) => {
    return text
      .replace(/\{customerName\}/g, customer?.name || "Customer")
      .replace(/\{packageName\}/g, packageName)
      .replace(/\{proposalTotal\}/g, proposalTotal);
  };

  const brandPrimary = getBrandValue(branding.primaryColor, "#2563EB");
  const brandSecondary = getBrandValue(branding.secondaryColor, "#0F172A");
  const companyName = getBrandValue(branding.companyName, "Paint Office Pro");
  const companyEmail = getBrandValue(branding.email);
  const companyPhone = getBrandValue(branding.phone);
  const companyWebsite = getBrandValue(branding.website);
  const brandAddress = formatBrandAddress(branding);

  if (loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#f8fafc",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" />
        <Text style={{ marginTop: 16, color: "#64748b" }}>
          Loading thank you page...
        </Text>
      </SafeAreaView>
    );
  }

  if (!estimate) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#f8fafc",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 760,
            backgroundColor: "#ffffff",
            borderRadius: 22,
            borderWidth: 1,
            borderColor: "#e2e8f0",
            padding: 24,
            alignItems: "center",
          }}
        >
          <Text
            style={{
              fontSize: 24,
              fontWeight: "700",
              color: "#0f172a",
              marginBottom: 8,
            }}
          >
            Thank You
          </Text>

          <Text
            style={{
              fontSize: 15,
              color: "#64748b",
              textAlign: "center",
              lineHeight: 22,
            }}
          >
            Your response has been received.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 18,
          paddingVertical: 24,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 760 }}>
          <View
            style={{
              backgroundColor: brandPrimary,
              borderRadius: 26,
              padding: 28,
              marginBottom: 18,
              alignItems: "center",
            }}
          >
            {!!branding.logoUri && (
              <Image
                source={{ uri: branding.logoUri }}
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 12,
                  backgroundColor: "#ffffff",
                  marginBottom: 14,
                }}
                resizeMode="contain"
              />
            )}

            <Text
              style={{
                color: "#dbeafe",
                fontSize: 13,
                fontWeight: "700",
                marginBottom: 8,
                textTransform: "uppercase",
                letterSpacing: 0.5,
              }}
            >
              {companyName}
            </Text>

            <Text
              style={{
                color: "#ffffff",
                fontSize: 32,
                fontWeight: "700",
                textAlign: "center",
              }}
            >
              {replaceTokens(settings.thankYouHeading)}
            </Text>

            {(companyEmail || companyPhone || companyWebsite || brandAddress) && (
              <View style={{ marginTop: 14, alignItems: "center" }}>
                {!!companyEmail && (
                  <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 4 }}>
                    {companyEmail}
                  </Text>
                )}
                {!!companyPhone && (
                  <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 4 }}>
                    {companyPhone}
                  </Text>
                )}
                {!!companyWebsite && (
                  <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 4 }}>
                    {companyWebsite}
                  </Text>
                )}
                {!!brandAddress && (
                  <Text
                    style={{
                      color: "#dbeafe",
                      fontSize: 14,
                      textAlign: "center",
                    }}
                  >
                    {brandAddress}
                  </Text>
                )}
              </View>
            )}
          </View>

          <View
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "#e2e8f0",
              padding: 24,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                fontSize: 18,
                color: brandSecondary,
                lineHeight: 28,
                textAlign: "center",
                marginBottom: 16,
              }}
            >
              {replaceTokens(settings.thankYouBody)}
            </Text>

            <Text
              style={{
                fontSize: 16,
                color: "#64748b",
                lineHeight: 25,
                textAlign: "center",
              }}
            >
              {replaceTokens(settings.thankYouFollowUp)}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "#e2e8f0",
              padding: 20,
            }}
          >
            <Text
              style={{
                fontSize: 20,
                fontWeight: "700",
                color: "#0f172a",
                marginBottom: 16,
              }}
            >
              Proposal Summary
            </Text>

            <View style={{ marginBottom: 14 }}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#64748b",
                  marginBottom: 4,
                  textTransform: "uppercase",
                  letterSpacing: 0.4,
                }}
              >
                Customer
              </Text>
              <Text
                style={{
                  fontSize: 17,
                  color: "#0f172a",
                  fontWeight: "600",
                }}
              >
                {customer?.name || "Unknown Customer"}
              </Text>
            </View>

            <View style={{ marginBottom: 14 }}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#64748b",
                  marginBottom: 4,
                  textTransform: "uppercase",
                  letterSpacing: 0.4,
                }}
              >
                Accepted Package
              </Text>
              <Text
                style={{
                  fontSize: 17,
                  color: "#0f172a",
                  fontWeight: "600",
                }}
              >
                {packageName}
              </Text>
            </View>

            <View>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#64748b",
                  marginBottom: 4,
                  textTransform: "uppercase",
                  letterSpacing: 0.4,
                }}
              >
                Total
              </Text>
              <Text
                style={{
                  fontSize: 24,
                  color: brandPrimary,
                  fontWeight: "800",
                }}
              >
                {proposalTotal}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}