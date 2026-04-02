import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as subcontractorsLib from "@/lib/subcontractors";

export default function EditSubcontractorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const subcontractorId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [tradeType, setTradeType] = useState("");
  const [phone, setPhone] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [isActive, setIsActive] = useState(true);

  const canSave = useMemo(() => {
    return (
      !!subcontractorId &&
      name.trim().length > 0 &&
      !saving &&
      !loading &&
      !notFound
    );
  }, [subcontractorId, name, saving, loading, notFound]);

  useEffect(() => {
    let isMounted = true;

    const loadSubcontractor = async () => {
      if (!subcontractorId) {
        if (isMounted) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      try {
        setLoading(true);
        setNotFound(false);

        const subcontractor = await subcontractorsLib.getSubcontractorById(
          subcontractorId
        );

        if (!isMounted) return;

        if (!subcontractor) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        setName(subcontractor.name || subcontractor.fullName || "");
        setCompanyName(subcontractor.companyName || subcontractor.company || "");
        setTradeType(
          subcontractor.tradeType ||
            subcontractor.trade ||
            subcontractor.serviceType ||
            ""
        );
        setPhone(subcontractor.phone || "");
        setMobile(subcontractor.mobile || "");
        setEmail(subcontractor.email || "");
        setNotes(subcontractor.notes || "");
        setIsActive(String(subcontractor.status || "active") !== "inactive");
      } catch (error) {
        console.error("Failed to load subcontractor:", error);
        if (isMounted) {
          Alert.alert("Error", "Could not load subcontractor.");
          setNotFound(true);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadSubcontractor();

    return () => {
      isMounted = false;
    };
  }, [subcontractorId]);

  const handleSave = async () => {
    if (!subcontractorId) {
      Alert.alert("Missing ID", "Subcontractor ID is missing.");
      return;
    }

    if (!name.trim()) {
      Alert.alert("Missing name", "Please enter a subcontractor name.");
      return;
    }

    try {
      setSaving(true);

      const updated = await subcontractorsLib.updateSubcontractor(subcontractorId, {
        name: name.trim(),
        fullName: name.trim(),
        companyName: companyName.trim(),
        tradeType: tradeType.trim(),
        phone: phone.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        notes: notes.trim(),
        status: isActive ? "active" : "inactive",
      });

      if (!updated) {
        Alert.alert("Not found", "Subcontractor could not be updated.");
        return;
      }

      router.replace({
        pathname: "/subcontractors/[id]",
        params: { id: updated.id },
      });
    } catch (error) {
      console.error("Failed to update subcontractor:", error);
      Alert.alert("Error", "Could not update subcontractor.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!subcontractorId) return;

    Alert.alert(
      "Delete Subcontractor",
      "Are you sure you want to delete this subcontractor?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const deleted = await subcontractorsLib.deleteSubcontractor(
                subcontractorId
              );

              if (!deleted) {
                Alert.alert("Not found", "Subcontractor could not be deleted.");
                return;
              }

              router.replace("/schedule" as any);
            } catch (error) {
              console.error("Failed to delete subcontractor:", error);
              Alert.alert("Error", "Could not delete subcontractor.");
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerWrap}>
          <Text style={styles.loadingText}>Loading subcontractor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (notFound) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Subcontractor</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.centerWrap}>
          <Text style={styles.notFoundTitle}>Subcontractor not found</Text>
          <Text style={styles.notFoundText}>
            This subcontractor record could not be loaded.
          </Text>

          <TouchableOpacity
            style={styles.returnButton}
            onPress={() => router.back()}
          >
            <Text style={styles.returnButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Subcontractor</Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Basic Info</Text>

            <Text style={styles.label}>Name *</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Subcontractor name"
              style={styles.input}
            />

            <Text style={styles.label}>Company Name</Text>
            <TextInput
              value={companyName}
              onChangeText={setCompanyName}
              placeholder="Company name"
              style={styles.input}
            />

            <Text style={styles.label}>Trade / Service Type</Text>
            <TextInput
              value={tradeType}
              onChangeText={setTradeType}
              placeholder="Drywall, Flooring, Trim..."
              style={styles.input}
            />

            <View style={styles.switchRow}>
              <View style={styles.switchTextWrap}>
                <Text style={styles.labelNoMargin}>Active Status</Text>
                <Text style={styles.helpText}>Turn off if inactive.</Text>
              </View>
              <Switch value={isActive} onValueChange={setIsActive} />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Contact</Text>

            <Text style={styles.label}>Phone</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone"
              style={styles.input}
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>Mobile</Text>
            <TextInput
              value={mobile}
              onChangeText={setMobile}
              placeholder="Mobile"
              style={styles.input}
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Notes"
              style={[styles.input, styles.textArea]}
              multiline
              textAlignVertical="top"
            />
          </View>

          <TouchableOpacity
            style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
            disabled={!canSave}
            onPress={handleSave}
          >
            <Text style={styles.saveButtonText}>
              {saving ? "Saving..." : "Save Changes"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
            <Text style={styles.deleteButtonText}>Delete Subcontractor</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingBottom: 40,
  },
  centerWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    fontSize: 15,
    color: "#6B7280",
  },
  notFoundTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  notFoundText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  returnButton: {
    backgroundColor: "#111827",
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  returnButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  backButton: {
    minWidth: 60,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2563EB",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
  },
  headerSpacer: {
    minWidth: 60,
  },
  card: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 8,
    marginTop: 12,
  },
  labelNoMargin: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
  },
  input: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
  },
  textArea: {
    minHeight: 120,
  },
  switchRow: {
    marginTop: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  switchTextWrap: {
    flex: 1,
  },
  helpText: {
    marginTop: 4,
    fontSize: 12,
    color: "#6B7280",
  },
  saveButton: {
    marginHorizontal: 16,
    marginTop: 20,
    backgroundColor: "#111827",
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: {
    backgroundColor: "#9CA3AF",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  deleteButton: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  deleteButtonText: {
    color: "#DC2626",
    fontSize: 15,
    fontWeight: "700",
  },
});