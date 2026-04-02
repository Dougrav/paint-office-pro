import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  getEstimateById,
  updateEstimate,
  getEstimateTotal,
  type Estimate,
  type PackageType,
} from "@/lib/estimates";
import {
  loadCustomers,
  getCustomerDefaultAddressLine,
  getCustomerDefaultEmailLine,
  getCustomerDefaultPhoneLine,
  type Customer,
} from "@/lib/customers";
import {
  loadCompanyBranding,
  type CompanyBranding,
} from "@/lib/company";

type PackageCard = {
  key: PackageType;
  label: string;
  price: string;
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

function getCompanyInitials(name: string) {
  const clean = String(name || "").trim();
  if (!clean) return "PO";

  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

export default function ProposalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [branding, setBranding] = useState<CompanyBranding>(defaultBranding);
  const [loading, setLoading] = useState(true);
  const [savingAction, setSavingAction] = useState<"accept" | "decline" | null>(
    null
  );
  const [selectedPackage, setSelectedPackage] = useState<PackageType | null>(
    null
  );

  useEffect(() => {
    loadProposal();
  }, [id]);

  const loadProposal = async () => {
    try {
      setLoading(true);

      const [foundEstimate, allCustomers] = await Promise.all([
        getEstimateById(String(id || "")),
        loadCustomers(),
      ]);

      if (!foundEstimate) {
        setEstimate(null);
        setCustomer(null);
        setSelectedPackage(null);
        setBranding(defaultBranding);
        return;
      }

      setEstimate(foundEstimate);

      const foundCustomer =
        allCustomers.find((c) => c.id === foundEstimate.customer_id) || null;
      setCustomer(foundCustomer);

      if (foundEstimate.selected_package) {
        setSelectedPackage(foundEstimate.selected_package);
      } else if (
        foundEstimate.estimate_type === "package" &&
        foundEstimate.package_totals
      ) {
        setSelectedPackage("package1");
      } else {
        setSelectedPackage(null);
      }

      let loadedBranding: CompanyBranding | null = null;

      try {
        const loader = loadCompanyBranding as any;

        if (foundEstimate.company_id) {
          loadedBranding = await loader(foundEstimate.company_id);
        }

        if (!loadedBranding) {
          loadedBranding = await loader();
        }
      } catch (brandingError) {
        console.warn("Error loading company branding:", brandingError);
      }

      setBranding(loadedBranding || defaultBranding);
    } catch (error) {
      console.error("Error loading proposal:", error);
      setEstimate(null);
      setCustomer(null);
      setSelectedPackage(null);
      setBranding(defaultBranding);
    } finally {
      setLoading(false);
    }
  };

  const packageCards: PackageCard[] = useMemo(() => {
    if (
      !estimate ||
      estimate.estimate_type !== "package" ||
      !estimate.package_totals
    ) {
      return [];
    }

    return [
      {
        key: "package1",
        label: "Basic",
        price: estimate.package_totals.package1,
      },
      {
        key: "package2",
        label: "Standard",
        price: estimate.package_totals.package2,
      },
      {
        key: "package3",
        label: "Premium",
        price: estimate.package_totals.package3,
      },
    ];
  }, [estimate]);

  const proposalTotal = useMemo(() => {
    if (!estimate) return "$0.00";

    if (
      estimate.estimate_type === "package" &&
      estimate.package_totals &&
      selectedPackage
    ) {
      return estimate.package_totals[selectedPackage];
    }

    return getEstimateTotal(estimate);
  }, [estimate, selectedPackage]);

  const statusText =
    estimate?.status === "accepted"
      ? "Accepted"
      : estimate?.status === "rejected"
      ? "Declined"
      : estimate?.status === "sent"
      ? "Sent"
      : "Draft";

  const statusColor =
    estimate?.status === "accepted"
      ? "#166534"
      : estimate?.status === "rejected"
      ? "#B91C1C"
      : estimate?.status === "sent"
      ? "#1D4ED8"
      : "#475569";

  const statusBg =
    estimate?.status === "accepted"
      ? "#DCFCE7"
      : estimate?.status === "rejected"
      ? "#FEE2E2"
      : estimate?.status === "sent"
      ? "#DBEAFE"
      : "#E2E8F0";

  const handleAccept = async () => {
    if (!estimate) return;

    try {
      setSavingAction("accept");

      if (estimate.estimate_type === "package" && !selectedPackage) {
        Alert.alert("Select Package", "Please select a package before continuing.");
        return;
      }

      const updated = await updateEstimate(estimate.id, {
        selected_package:
          estimate.estimate_type === "package"
            ? selectedPackage || "package1"
            : undefined,
      });

      if (!updated) {
        Alert.alert("Error", "Could not continue to signature.");
        return;
      }

      setEstimate(updated);

      if (updated.selected_package) {
        setSelectedPackage(updated.selected_package);
      }

      router.push(`/sign-proposal/${estimate.id}`);
    } catch (error) {
      console.error("Error continuing to signature:", error);
      Alert.alert("Error", "Could not continue to signature.");
    } finally {
      setSavingAction(null);
    }
  };

  const handleDecline = async () => {
    if (!estimate) return;

    try {
      setSavingAction("decline");

      const updated = await updateEstimate(estimate.id, {
        status: "rejected",
      });

      if (!updated) {
        Alert.alert("Error", "Could not decline proposal.");
        return;
      }

      setEstimate(updated);

      Alert.alert("Proposal Declined", "This proposal has been declined.");
    } catch (error) {
      console.error("Error declining proposal:", error);
      Alert.alert("Error", "Could not decline proposal.");
    } finally {
      setSavingAction(null);
    }
  };

  const brandPrimary = getBrandValue(branding.primaryColor, "#2563EB");
  const brandSecondary = getBrandValue(branding.secondaryColor, "#0F172A");
  const brandAccent = getBrandValue(branding.accentColor, "#E5E7EB");
  const brandAddress = formatBrandAddress(branding);
  const companyName = getBrandValue(branding.companyName, "Paint Office Pro");
  const legalName = getBrandValue(branding.legalBusinessName);
  const ownerName = getBrandValue(branding.ownerName);
  const companyEmail = getBrandValue(branding.email);
  const companyPhone = getBrandValue(branding.phone);
  const companyWebsite = getBrandValue(branding.website);
  const estimateNotes = getBrandValue(branding.estimateNotes);
  const companyInitials = getCompanyInitials(companyName);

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
          Loading proposal...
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
            Proposal not found
          </Text>
          <Text
            style={{
              fontSize: 15,
              color: "#64748b",
              textAlign: "center",
              lineHeight: 22,
            }}
          >
            We could not find a proposal for this estimate.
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
          paddingHorizontal: 18,
          paddingTop: 18,
          paddingBottom: 140,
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
                justifyContent: "space-between",
                alignItems: "flex-start",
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
                    marginBottom: 12,
                  }}
                >
                  Painting Proposal
                </Text>

                {!!legalName && (
                  <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 4 }}>
                    {legalName}
                  </Text>
                )}
                {!!ownerName && (
                  <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 4 }}>
                    {ownerName}
                  </Text>
                )}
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
                  <Text style={{ color: "#dbeafe", fontSize: 14, marginTop: 2 }}>
                    {brandAddress}
                  </Text>
                )}
              </View>

              {!!branding.logoUri ? (
                <Image
                  source={{ uri: branding.logoUri }}
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 12,
                    backgroundColor: "#ffffff",
                  }}
                  resizeMode="contain"
                />
              ) : (
                <View
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 12,
                    backgroundColor: "#ffffff",
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 6,
                  }}
                >
                  <Text
                    style={{
                      color: brandPrimary,
                      fontSize: 22,
                      fontWeight: "800",
                    }}
                  >
                    {companyInitials}
                  </Text>
                </View>
              )}
            </View>

            <View
              style={{
                height: 4,
                backgroundColor: brandAccent || "#E5E7EB",
                marginTop: 16,
                borderRadius: 999,
              }}
            />

            <View
              style={{
                alignSelf: "flex-start",
                backgroundColor: statusBg,
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 6,
                marginTop: 18,
              }}
            >
              <Text
                style={{
                  color: statusColor,
                  fontSize: 13,
                  fontWeight: "700",
                }}
              >
                {statusText}
              </Text>
            </View>
          </View>

          <View
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "#e2e8f0",
              padding: 22,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                color: brandSecondary,
                fontSize: 22,
                fontWeight: "700",
                marginBottom: 16,
              }}
            >
              Proposal For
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
                  fontSize: 18,
                  fontWeight: "700",
                  color: "#0f172a",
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
                Email
              </Text>
              <Text style={{ fontSize: 16, color: "#0f172a" }}>
                {customer
                  ? getCustomerDefaultEmailLine(customer) || "Not provided"
                  : "Not provided"}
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
                Phone
              </Text>
              <Text style={{ fontSize: 16, color: "#0f172a" }}>
                {customer
                  ? getCustomerDefaultPhoneLine(customer) || "Not provided"
                  : "Not provided"}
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
                Address
              </Text>
              <Text style={{ fontSize: 16, color: "#0f172a" }}>
                {customer
                  ? getCustomerDefaultAddressLine(customer) || "Not provided"
                  : "Not provided"}
              </Text>
            </View>
          </View>

          {packageCards.length > 0 ? (
            <View
              style={{
                backgroundColor: "#ffffff",
                borderRadius: 22,
                borderWidth: 1,
                borderColor: "#e2e8f0",
                padding: 22,
                marginBottom: 16,
              }}
            >
              <Text
                style={{
                  color: brandSecondary,
                  fontSize: 22,
                  fontWeight: "700",
                  marginBottom: 18,
                }}
              >
                Select Your Package
              </Text>

              {packageCards.map((pkg) => {
                const isSelected = selectedPackage === pkg.key;

                return (
                  <TouchableOpacity
                    key={pkg.key}
                    onPress={() => setSelectedPackage(pkg.key)}
                    style={{
                      borderWidth: 2,
                      borderColor: isSelected ? brandPrimary : "#e2e8f0",
                      backgroundColor: isSelected ? "#eff6ff" : "#ffffff",
                      borderRadius: 18,
                      padding: 18,
                      marginBottom: 14,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 18,
                        fontWeight: "700",
                        color: "#0f172a",
                        marginBottom: 6,
                      }}
                    >
                      {pkg.label}
                    </Text>

                    <Text
                      style={{
                        fontSize: 28,
                        fontWeight: "700",
                        color: isSelected ? brandPrimary : "#0f172a",
                      }}
                    >
                      {pkg.price}
                    </Text>

                    <Text
                      style={{
                        marginTop: 8,
                        fontSize: 14,
                        color: "#64748b",
                      }}
                    >
                      {isSelected ? "Selected package" : "Tap to select this package"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          <View
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "#e2e8f0",
              padding: 22,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                color: brandSecondary,
                fontSize: 22,
                fontWeight: "700",
                marginBottom: 16,
              }}
            >
              Proposal Summary
            </Text>

            <View
              style={{
                backgroundColor: brandAccent || "#f8fafc",
                borderRadius: 16,
                padding: 18,
                marginBottom: 16,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#64748b",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: 0.4,
                }}
              >
                Total
              </Text>

              <Text
                style={{
                  fontSize: 34,
                  fontWeight: "800",
                  color: brandPrimary,
                }}
              >
                {proposalTotal}
              </Text>
            </View>

            {estimate.estimate_type === "custom" &&
            Array.isArray((estimate as any).lineItems) &&
            (estimate as any).lineItems.length > 0 ? (
              <View>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "700",
                    color: "#0f172a",
                    marginBottom: 12,
                  }}
                >
                  Line Items
                </Text>

                {(estimate as any).lineItems.map((item: any, index: number) => (
                  <View
                    key={item?.id || `${item?.description || "item"}-${index}`}
                    style={{
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: "#e2e8f0",
                      paddingVertical: 12,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 16,
                        fontWeight: "600",
                        color: "#0f172a",
                        marginBottom: 4,
                      }}
                    >
                      {item?.description || `Item ${index + 1}`}
                    </Text>
                    <Text style={{ fontSize: 14, color: "#64748b" }}>
                      Qty: {Number(item?.quantity) || 0} • Rate: {item?.price || "$0.00"} •
                      Total: {item?.total || "$0.00"}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {!!estimateNotes && (
              <View
                style={{
                  marginTop: 18,
                  paddingTop: 18,
                  borderTopWidth: 1,
                  borderTopColor: "#e2e8f0",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: "#64748b",
                    marginBottom: 6,
                    textTransform: "uppercase",
                    letterSpacing: 0.4,
                  }}
                >
                  Notes
                </Text>
                <Text
                  style={{
                    fontSize: 15,
                    color: "#334155",
                    lineHeight: 24,
                  }}
                >
                  {estimateNotes}
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "#ffffff",
          borderTopWidth: 1,
          borderTopColor: "#e2e8f0",
          paddingHorizontal: 18,
          paddingTop: 14,
          paddingBottom: 20,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 760,
            alignSelf: "center",
            flexDirection: "row",
            gap: 12,
          }}
        >
          <TouchableOpacity
            onPress={handleDecline}
            disabled={savingAction !== null}
            style={{
              flex: 1,
              backgroundColor: "#ffffff",
              borderWidth: 1,
              borderColor: "#fecaca",
              borderRadius: 14,
              paddingVertical: 16,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {savingAction === "decline" ? (
              <ActivityIndicator size="small" color="#b91c1c" />
            ) : (
              <Text
                style={{
                  color: "#b91c1c",
                  fontSize: 16,
                  fontWeight: "700",
                }}
              >
                Decline
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleAccept}
            disabled={savingAction !== null}
            style={{
              flex: 1,
              backgroundColor: brandPrimary,
              borderRadius: 14,
              paddingVertical: 16,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {savingAction === "accept" ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text
                style={{
                  color: "#ffffff",
                  fontSize: 16,
                  fontWeight: "700",
                }}
              >
                Accept & Sign
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}