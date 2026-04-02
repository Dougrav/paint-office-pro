import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  TextInput,
  Pressable,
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
import { loadCustomers, type Customer } from "@/lib/customers";
import { createWorkOrderFromEstimate } from "@/lib/workOrders";

type PackageCard = {
  key: PackageType;
  label: string;
  price: string;
};

export default function SignProposalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [fullName, setFullName] = useState("");
  const [signatureAccepted, setSignatureAccepted] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    loadSignaturePage();
  }, [id]);

  const loadSignaturePage = async () => {
    try {
      setLoading(true);
      setErrorMessage("");
      setSuccessMessage("");

      const foundEstimate = await getEstimateById(String(id || ""));
      const allCustomers = await loadCustomers();

      if (!foundEstimate) {
        setEstimate(null);
        setCustomer(null);
        return;
      }

      setEstimate(foundEstimate);

      const foundCustomer =
        allCustomers.find((c) => c.id === foundEstimate.customer_id) || null;
      setCustomer(foundCustomer);

      const existingSignatureName = (foundEstimate as any).signature_name;
      if (existingSignatureName) {
        setFullName(existingSignatureName);
      }
    } catch (error) {
      console.error("Error loading signature page:", error);
      setEstimate(null);
      setCustomer(null);
      setErrorMessage("Could not load the signature page.");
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

  const selectedPackageLabel = useMemo(() => {
    if (!estimate?.selected_package) return null;

    if (estimate.selected_package === "package1") return "Basic";
    if (estimate.selected_package === "package2") return "Standard";
    if (estimate.selected_package === "package3") return "Premium";
    return estimate.selected_package;
  }, [estimate]);

  const selectedPackageTotal = useMemo(() => {
    if (
      !estimate ||
      estimate.estimate_type !== "package" ||
      !estimate.package_totals ||
      !estimate.selected_package
    ) {
      return null;
    }

    return estimate.package_totals[estimate.selected_package];
  }, [estimate]);

  const proposalTotal = useMemo(() => {
    if (!estimate) return "$0.00";

    if (estimate.estimate_type === "package" && selectedPackageTotal) {
      return selectedPackageTotal;
    }

    return getEstimateTotal(estimate);
  }, [estimate, selectedPackageTotal]);

  const handleSubmitSignature = async () => {
    if (!estimate || submitting) return;

    console.log("[Proposal Sign] acceptance started", {
      estimateId: estimate.id,
      estimateType: estimate.estimate_type,
      selectedPackage: (estimate as any).selected_package || null,
      existingWorkOrderId: (estimate as any).workOrderId || null,
    });

    setErrorMessage("");
    setSuccessMessage("");

    if (!fullName.trim()) {
      setErrorMessage("Please type your full legal name.");
      return;
    }

    if (!signatureAccepted) {
      setErrorMessage(
        "Please confirm that you agree to sign electronically."
      );
      return;
    }

    if (estimate.estimate_type === "package" && !estimate.selected_package) {
      setErrorMessage("A package must be selected before signing.");
      return;
    }

    try {
      setSubmitting(true);

      const signedAt = new Date().toISOString();

      const updated = await updateEstimate(estimate.id, {
        status: "accepted",
        signature_name: fullName.trim(),
        signature_date: signedAt,
        signature_type: "typed",
      } as any);

      if (!updated) {
        setErrorMessage("Could not save the signature.");
        return;
      }

      console.log("[Proposal Sign] estimate accepted", {
        estimateId: updated.id,
        status: updated.status,
        selectedPackage: (updated as any).selected_package || null,
      });

      let finalEstimate = updated;

      if ((updated as any).workOrderId) {
        console.log("[Proposal Sign] work order already linked, skipping create", {
          estimateId: updated.id,
          workOrderId: (updated as any).workOrderId,
        });
      } else {
        try {
          console.log("[Proposal Sign] work order create attempt", {
            estimateId: updated.id,
          });

          const createdWorkOrder = await createWorkOrderFromEstimate(
            updated as any
          );

          console.log("[Proposal Sign] work order created successfully", {
            estimateId: updated.id,
            workOrderId: (createdWorkOrder as any)?.id || null,
          });

          if (createdWorkOrder?.id) {
            const estimateWithWorkOrder = await updateEstimate(updated.id, {
              workOrderId: createdWorkOrder.id,
            } as any);

            if (estimateWithWorkOrder) {
              finalEstimate = estimateWithWorkOrder;
            }
          } else {
            const reloadedEstimate = await getEstimateById(updated.id);
            if (reloadedEstimate) {
              finalEstimate = reloadedEstimate;
            }
          }
        } catch (workOrderError) {
          console.error("[Proposal Sign] work order creation failed", workOrderError);
          setErrorMessage(
            "Proposal was signed, but the work order could not be created."
          );
          setEstimate(finalEstimate);
          return;
        }
      }

      setEstimate(finalEstimate);
      setSuccessMessage("Proposal signed successfully.");
      console.log("[Proposal Sign] acceptance completed", {
        estimateId: finalEstimate.id,
        workOrderId: (finalEstimate as any).workOrderId || null,
      });

      setTimeout(() => {
        router.replace(`/proposal-thank-you/${finalEstimate.id}`);
      }, 900);
    } catch (error) {
      console.error("Error submitting signature:", error);
      setErrorMessage("Could not complete signature.");
    } finally {
      setSubmitting(false);
    }
  };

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
          Loading signature page...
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
            We could not find this proposal to sign.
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
              backgroundColor: "#2563eb",
              borderRadius: 26,
              padding: 24,
              marginBottom: 16,
            }}
          >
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
              Paint Office Pro
            </Text>

            <Text
              style={{
                color: "#ffffff",
                fontSize: 30,
                fontWeight: "700",
                marginBottom: 10,
              }}
            >
              Sign Proposal
            </Text>

            <Text
              style={{
                color: "#dbeafe",
                fontSize: 15,
                lineHeight: 22,
              }}
            >
              Review the selected proposal details and sign electronically below.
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
                style={{ fontSize: 17, color: "#0f172a", fontWeight: "600" }}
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
                Address
              </Text>
              <Text style={{ fontSize: 16, color: "#0f172a", lineHeight: 22 }}>
                {customer?.address || "No address"}
              </Text>
            </View>

            {estimate.estimate_type === "package" && selectedPackageLabel ? (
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
                  Selected Package
                </Text>
                <Text
                  style={{ fontSize: 16, color: "#0f172a", fontWeight: "600" }}
                >
                  {selectedPackageLabel}
                </Text>
              </View>
            ) : null}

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
                  fontSize: 32,
                  fontWeight: "800",
                  color: "#0f172a",
                }}
              >
                {proposalTotal}
              </Text>
            </View>
          </View>

          {estimate.estimate_type === "package" && packageCards.length > 0 ? (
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
                  fontSize: 18,
                  fontWeight: "700",
                  color: "#0f172a",
                  marginBottom: 12,
                }}
              >
                Package Selected
              </Text>

              {packageCards.map((pkg) => {
                const isSelected = estimate.selected_package === pkg.key;

                return (
                  <View
                    key={pkg.key}
                    style={{
                      borderWidth: 2,
                      borderColor: isSelected ? "#2563eb" : "#e2e8f0",
                      backgroundColor: isSelected ? "#eff6ff" : "#ffffff",
                      borderRadius: 18,
                      padding: 16,
                      marginBottom: 12,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <View>
                        <Text
                          style={{
                            fontSize: 17,
                            fontWeight: "700",
                            color: "#0f172a",
                          }}
                        >
                          {pkg.label}
                        </Text>
                        <Text style={{ fontSize: 14, color: "#64748b" }}>
                          {pkg.key}
                        </Text>
                      </View>

                      <View style={{ alignItems: "flex-end" }}>
                        <Text
                          style={{
                            fontSize: 20,
                            fontWeight: "700",
                            color: "#2563eb",
                          }}
                        >
                          {pkg.price}
                        </Text>
                        {isSelected ? (
                          <Text
                            style={{
                              marginTop: 4,
                              fontSize: 13,
                              fontWeight: "700",
                              color: "#2563eb",
                            }}
                          >
                            Selected
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  </View>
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
              padding: 20,
              marginBottom: 16,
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
              Electronic Signature
            </Text>

            <Text
              style={{
                fontSize: 15,
                color: "#64748b",
                lineHeight: 22,
                marginBottom: 16,
              }}
            >
              Type your full legal name below to sign electronically.
            </Text>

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
              Full Legal Name
            </Text>

            <TextInput
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                if (errorMessage) setErrorMessage("");
              }}
              placeholder="Type your full name"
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
                marginBottom: 16,
              }}
            />

            <Pressable
              onPress={() => {
                setSignatureAccepted(!signatureAccepted);
                if (errorMessage) setErrorMessage("");
              }}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
              }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  marginTop: 2,
                  marginRight: 10,
                  borderWidth: 2,
                  borderColor: signatureAccepted ? "#2563eb" : "#94a3b8",
                  backgroundColor: signatureAccepted ? "#2563eb" : "#ffffff",
                }}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 14,
                  color: "#334155",
                  lineHeight: 21,
                }}
              >
                By checking this box and typing my name above, I agree to sign
                this proposal electronically and confirm that I am authorized to
                approve this work.
              </Text>
            </Pressable>

            {errorMessage ? (
              <View
                style={{
                  marginTop: 16,
                  backgroundColor: "#fef2f2",
                  borderWidth: 1,
                  borderColor: "#fecaca",
                  borderRadius: 12,
                  padding: 12,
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
            ) : null}

            {successMessage ? (
              <View
                style={{
                  marginTop: 16,
                  backgroundColor: "#f0fdf4",
                  borderWidth: 1,
                  borderColor: "#bbf7d0",
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <Text
                  style={{
                    color: "#166534",
                    fontSize: 14,
                    fontWeight: "600",
                  }}
                >
                  {successMessage}
                </Text>
              </View>
            ) : null}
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
          paddingBottom: 24,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 760,
            alignSelf: "center",
          }}
        >
          <TouchableOpacity
            onPress={handleSubmitSignature}
            disabled={submitting}
            style={{
              backgroundColor: "#2563eb",
              borderRadius: 14,
              paddingVertical: 16,
              alignItems: "center",
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text
                style={{
                  color: "#ffffff",
                  fontWeight: "700",
                  fontSize: 16,
                }}
              >
                Submit Signature
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}