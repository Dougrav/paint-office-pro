import React, { useState } from "react";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";

import { createCompany } from "@/lib/companies";
import { saveCompanyBranding } from "@/lib/company";

export default function CreateCompanyScreen() {
  const router = useRouter();

  const [companyName, setCompanyName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!companyName.trim()) {
      Alert.alert("Missing company name", "Please enter a company name.");
      return;
    }

    try {
      setSaving(true);

      const company = await createCompany({
        name: companyName.trim(),
        owner_name: ownerName.trim(),
        owner_email: ownerEmail.trim(),
        phone: phone.trim(),
      });

      await saveCompanyBranding({
        company_id: company.id,
        companyName: company.name,
        ownerName: company.owner_name || "",
        email: company.owner_email || "",
        phone: company.phone || "",
      });

      Alert.alert("Saved", "Company created successfully.", [
        {
          text: "OK",
          onPress: () =>
            router.replace(`/(saas)/companies/${company.id}` as any),
        },
      ]);
    } catch (error) {
      console.error("Create company failed:", error);
      Alert.alert("Error", "Failed to create company.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Create Company</Text>
        <Text style={styles.subtitle}>
          Add the company record first. Branding is initialized automatically.
        </Text>

        <View style={styles.card}>
          <Text style={styles.label}>Company Name</Text>
          <TextInput
            value={companyName}
            onChangeText={setCompanyName}
            placeholder="ABC Painting"
            style={styles.input}
          />

          <Text style={styles.label}>Owner Name</Text>
          <TextInput
            value={ownerName}
            onChangeText={setOwnerName}
            placeholder="Doug Ravish"
            style={styles.input}
          />

          <Text style={styles.label}>Owner Email</Text>
          <TextInput
            value={ownerEmail}
            onChangeText={setOwnerEmail}
            placeholder="owner@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />

          <Text style={styles.label}>Phone</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="574-000-0000"
            keyboardType="phone-pad"
            style={styles.input}
          />
        </View>

        <TouchableOpacity
          style={[styles.primaryButton, saving && styles.primaryButtonDisabled]}
          onPress={handleSave}
          activeOpacity={0.9}
          disabled={saving}
        >
          <Text style={styles.primaryButtonText}>
            {saving ? "Saving..." : "Create Company"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.back()}
          activeOpacity={0.9}
          disabled={saving}
        >
          <Text style={styles.secondaryButtonText}>Cancel</Text>
        </TouchableOpacity>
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
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: "#64748B",
    marginBottom: 16,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
    fontSize: 15,
    color: "#0F172A",
  },
  primaryButton: {
    marginTop: 18,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  secondaryButton: {
    marginTop: 12,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: "#0F172A",
    fontSize: 16,
    fontWeight: "800",
  },
});