import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  loadProposalSettings,
  saveProposalSettings,
} from "@/lib/proposalSettings";
import {
  loadCompanyBranding,
  type CompanyBranding,
} from "@/lib/company";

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

export default function ProposalSettingsScreen() {
  const [heading, setHeading] = useState("");
  const [body, setBody] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [branding, setBranding] = useState<CompanyBranding>(defaultBranding);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      setErrorMessage("");
      setShowSuccess(false);

      const [settings, loadedBranding] = await Promise.all([
        loadProposalSettings(),
        loadCompanyBranding().catch(() => defaultBranding),
      ]);

      setHeading(settings.thankYouHeading || "");
      setBody(settings.thankYouBody || "");
      setFollowUp(settings.thankYouFollowUp || "");
      setBranding(loadedBranding || defaultBranding);
    } catch (error) {
      console.error("Failed to load settings", error);
      setErrorMessage("Could not load proposal settings.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setShowSuccess(false);
      setErrorMessage("");

      await saveProposalSettings({
        thankYouHeading: heading.trim(),
        thankYouBody: body.trim(),
        thankYouFollowUp: followUp.trim(),
      });

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error("Failed to save settings", error);
      setErrorMessage("Could not save proposal settings.");
    } finally {
      setSaving(false);
    }
  };

  const brandPrimary = getBrandValue(branding.primaryColor, "#2563EB");
  const companyName = getBrandValue(branding.companyName, "Paint Office Pro");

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
        <Text style={{ marginTop: 14, color: "#64748b" }}>
          Loading proposal settings...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 18,
          paddingBottom: 40,
          alignItems: "center",
        }}
      >
        <View style={{ width: "100%", maxWidth: 760 }}>
          <View
            style={{
              backgroundColor: brandPrimary,
              borderRadius: 26,
              padding: 24,
              marginBottom: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
              }}
            >
              <View style={{ flex: 1 }}>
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
                    fontSize: 30,
                    fontWeight: "700",
                    marginBottom: 10,
                  }}
                >
                  Proposal Settings
                </Text>

                <Text
                  style={{
                    color: "#dbeafe",
                    fontSize: 15,
                    lineHeight: 22,
                  }}
                >
                  Customize the thank-you message shown after a customer signs a
                  proposal.
                </Text>
              </View>

              {!!branding.logoUri && (
                <Image
                  source={{ uri: branding.logoUri }}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 12,
                    backgroundColor: "#ffffff",
                  }}
                  resizeMode="contain"
                />
              )}
            </View>
          </View>

          <View
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "#e2e8f0",
              padding: 20,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                fontSize: 20,
                fontWeight: "700",
                color: "#0f172a",
                marginBottom: 8,
              }}
            >
              Message Tokens
            </Text>

            <Text
              style={{
                fontSize: 15,
                color: "#64748b",
                lineHeight: 24,
              }}
            >
              You can use these placeholders in your thank-you message:
              {"\n\n"}• {"{customerName}"}{"\n"}• {"{packageName}"}{"\n"}•{" "}
              {"{proposalTotal}"}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "#e2e8f0",
              padding: 20,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                fontSize: 20,
                fontWeight: "700",
                color: "#0f172a",
                marginBottom: 18,
              }}
            >
              Thank-You Page Content
            </Text>

            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: "#475569",
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: 0.4,
                }}
              >
                Thank You Heading
              </Text>

              <TextInput
                value={heading}
                onChangeText={setHeading}
                placeholder="e.g. Thank You for Signing!"
                placeholderTextColor="#94a3b8"
                style={{
                  backgroundColor: "#ffffff",
                  borderWidth: 1,
                  borderColor: "#cbd5e1",
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 14,
                  fontSize: 16,
                  color: "#0f172a",
                }}
              />
            </View>

            <View style={{ marginBottom: 16 }}>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: "#475569",
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: 0.4,
                }}
              >
                Thank You Body
              </Text>

              <TextInput
                value={body}
                onChangeText={setBody}
                placeholder="Enter the main thank-you message..."
                placeholderTextColor="#94a3b8"
                multiline
                textAlignVertical="top"
                style={{
                  backgroundColor: "#ffffff",
                  borderWidth: 1,
                  borderColor: "#cbd5e1",
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 14,
                  minHeight: 110,
                  fontSize: 16,
                  color: "#0f172a",
                }}
              />
            </View>

            <View style={{ marginBottom: 8 }}>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: "#475569",
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: 0.4,
                }}
              >
                Follow Up Message
              </Text>

              <TextInput
                value={followUp}
                onChangeText={setFollowUp}
                placeholder="Enter the follow-up message..."
                placeholderTextColor="#94a3b8"
                multiline
                textAlignVertical="top"
                style={{
                  backgroundColor: "#ffffff",
                  borderWidth: 1,
                  borderColor: "#cbd5e1",
                  borderRadius: 14,
                  paddingHorizontal: 14,
                  paddingVertical: 14,
                  minHeight: 110,
                  fontSize: 16,
                  color: "#0f172a",
                }}
              />
            </View>
          </View>

          {!!errorMessage && (
            <View
              style={{
                backgroundColor: "#fee2e2",
                borderWidth: 1,
                borderColor: "#fecaca",
                borderRadius: 16,
                padding: 14,
                marginBottom: 16,
              }}
            >
              <Text
                style={{
                  color: "#b91c1c",
                  fontSize: 14,
                  fontWeight: "600",
                }}
              >
                {errorMessage}
              </Text>
            </View>
          )}

          {showSuccess && (
            <View
              style={{
                backgroundColor: "#dcfce7",
                borderWidth: 1,
                borderColor: "#bbf7d0",
                borderRadius: 16,
                padding: 14,
                marginBottom: 16,
              }}
            >
              <Text
                style={{
                  color: "#166534",
                  fontSize: 14,
                  fontWeight: "600",
                }}
              >
                Proposal settings saved successfully.
              </Text>
            </View>
          )}

          <Pressable
            onPress={handleSave}
            disabled={saving}
            style={{
              backgroundColor: saving ? "#93c5fd" : brandPrimary,
              borderRadius: 18,
              paddingVertical: 16,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text
                style={{
                  color: "#ffffff",
                  fontSize: 16,
                  fontWeight: "700",
                }}
              >
                Save Proposal Settings
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}