import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  CompanyBranding,
  loadCompanyBranding,
  saveCompanyBranding,
} from "@/lib/company";

type FormState = {
  companyName: string;
  legalBusinessName: string;
  ownerName: string;
  email: string;
  phone: string;
  website: string;

  billingAddress1: string;
  billingAddress2: string;
  billingCity: string;
  billingState: string;
  billingZip: string;

  logoUri: string;

  primaryColor: string;
  secondaryColor: string;
  accentColor: string;

  estimateNotes: string;
  invoiceNotes: string;
  paymentInstructions: string;
};

const emptyForm: FormState = {
  companyName: "",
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
};

function toFormState(branding: CompanyBranding): FormState {
  return {
    companyName: branding.companyName || "",
    legalBusinessName: branding.legalBusinessName || "",
    ownerName: branding.ownerName || "",
    email: branding.email || "",
    phone: branding.phone || "",
    website: branding.website || "",

    billingAddress1: branding.billingAddress1 || "",
    billingAddress2: branding.billingAddress2 || "",
    billingCity: branding.billingCity || "",
    billingState: branding.billingState || "",
    billingZip: branding.billingZip || "",

    logoUri: branding.logoUri || "",

    primaryColor: branding.primaryColor || "#2563EB",
    secondaryColor: branding.secondaryColor || "#0F172A",
    accentColor: branding.accentColor || "#E5E7EB",

    estimateNotes: branding.estimateNotes || "",
    invoiceNotes: branding.invoiceNotes || "",
    paymentInstructions: branding.paymentInstructions || "",
  };
}

export default function CompanyBrandingScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [companyId, setCompanyId] = useState<string>("");
  const [form, setForm] = useState<FormState>(emptyForm);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const branding = await loadCompanyBranding();
      setCompanyId(branding.company_id);
      setForm(toFormState(branding));
    } catch (error) {
      console.warn("CompanyBrandingScreen load failed", error);
      Alert.alert("Error", "Unable to load company branding.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const setField = useCallback((key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSave = useCallback(async () => {
    try {
      setSaving(true);

      await saveCompanyBranding({
        company_id: companyId || undefined,
        companyName: form.companyName.trim() || "Paint Office Pro",
        legalBusinessName: form.legalBusinessName.trim(),
        ownerName: form.ownerName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        website: form.website.trim(),

        billingAddress1: form.billingAddress1.trim(),
        billingAddress2: form.billingAddress2.trim(),
        billingCity: form.billingCity.trim(),
        billingState: form.billingState.trim(),
        billingZip: form.billingZip.trim(),

        logoUri: form.logoUri.trim(),

        primaryColor: form.primaryColor.trim() || "#2563EB",
        secondaryColor: form.secondaryColor.trim() || "#0F172A",
        accentColor: form.accentColor.trim() || "#E5E7EB",

        estimateNotes: form.estimateNotes,
        invoiceNotes: form.invoiceNotes,
        paymentInstructions: form.paymentInstructions,
      });

      Alert.alert("Saved", "Company branding has been updated.");
      await loadData();
    } catch (error) {
      console.warn("CompanyBrandingScreen save failed", error);
      Alert.alert("Error", "Unable to save company branding.");
    } finally {
      setSaving(false);
    }
  }, [companyId, form, loadData]);

  const locationLine = useMemo(() => {
    const city = form.billingCity.trim();
    const state = form.billingState.trim();
    if (city && state) return `${city}, ${state}`;
    return city || state || "No billing city/state set";
  }, [form.billingCity, form.billingState]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Loading company branding...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable style={styles.headerButton} onPress={() => router.back()}>
          <Text style={styles.headerButtonText}>Back</Text>
        </Pressable>

        <Text style={styles.headerTitle}>Company Branding</Text>

        <Pressable
          style={[styles.headerButton, styles.saveButton, saving && styles.disabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveButtonText}>{saving ? "Saving..." : "Save"}</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.previewCard}>
          <Text style={styles.previewTitle}>
            {form.companyName.trim() || "Paint Office Pro"}
          </Text>

          {!!form.email.trim() && <Text style={styles.previewText}>{form.email.trim()}</Text>}
          {!!form.phone.trim() && <Text style={styles.previewText}>{form.phone.trim()}</Text>}
          {!!form.website.trim() && <Text style={styles.previewText}>{form.website.trim()}</Text>}

          <Text style={styles.previewSubtle}>{locationLine}</Text>

          <View style={styles.colorRow}>
            <View style={styles.colorChipWrap}>
              <View
                style={[
                  styles.colorChip,
                  { backgroundColor: form.primaryColor.trim() || "#2563EB" },
                ]}
              />
              <Text style={styles.colorLabel}>Primary</Text>
            </View>

            <View style={styles.colorChipWrap}>
              <View
                style={[
                  styles.colorChip,
                  { backgroundColor: form.secondaryColor.trim() || "#0F172A" },
                ]}
              />
              <Text style={styles.colorLabel}>Secondary</Text>
            </View>

            <View style={styles.colorChipWrap}>
              <View
                style={[
                  styles.colorChip,
                  { backgroundColor: form.accentColor.trim() || "#E5E7EB" },
                ]}
              />
              <Text style={styles.colorLabel}>Accent</Text>
            </View>
          </View>
        </View>

        <Section title="Company Info">
          <Field
            label="Company Name"
            value={form.companyName}
            onChangeText={(v) => setField("companyName", v)}
          />
          <Field
            label="Legal Business Name"
            value={form.legalBusinessName}
            onChangeText={(v) => setField("legalBusinessName", v)}
          />
          <Field
            label="Owner Name"
            value={form.ownerName}
            onChangeText={(v) => setField("ownerName", v)}
          />
          <Field
            label="Email"
            value={form.email}
            onChangeText={(v) => setField("email", v)}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field
            label="Phone"
            value={form.phone}
            onChangeText={(v) => setField("phone", v)}
            keyboardType="phone-pad"
          />
          <Field
            label="Website"
            value={form.website}
            onChangeText={(v) => setField("website", v)}
            autoCapitalize="none"
          />
        </Section>

        <Section title="Billing Address">
          <Field
            label="Billing Address 1"
            value={form.billingAddress1}
            onChangeText={(v) => setField("billingAddress1", v)}
          />
          <Field
            label="Billing Address 2"
            value={form.billingAddress2}
            onChangeText={(v) => setField("billingAddress2", v)}
          />
          <Field
            label="Billing City"
            value={form.billingCity}
            onChangeText={(v) => setField("billingCity", v)}
          />
          <Field
            label="Billing State"
            value={form.billingState}
            onChangeText={(v) => setField("billingState", v)}
          />
          <Field
            label="Billing Zip"
            value={form.billingZip}
            onChangeText={(v) => setField("billingZip", v)}
          />
        </Section>

        <Section title="Branding">
          <Field
            label="Logo URI"
            value={form.logoUri}
            onChangeText={(v) => setField("logoUri", v)}
            autoCapitalize="none"
          />
          <Field
            label="Primary Color"
            value={form.primaryColor}
            onChangeText={(v) => setField("primaryColor", v)}
            autoCapitalize="none"
          />
          <Field
            label="Secondary Color"
            value={form.secondaryColor}
            onChangeText={(v) => setField("secondaryColor", v)}
            autoCapitalize="none"
          />
          <Field
            label="Accent Color"
            value={form.accentColor}
            onChangeText={(v) => setField("accentColor", v)}
            autoCapitalize="none"
          />
        </Section>

        <Section title="Defaults">
          <Field
            label="Default Estimate Notes"
            value={form.estimateNotes}
            onChangeText={(v) => setField("estimateNotes", v)}
            multiline
            numberOfLines={4}
          />
          <Field
            label="Default Invoice Notes"
            value={form.invoiceNotes}
            onChangeText={(v) => setField("invoiceNotes", v)}
            multiline
            numberOfLines={4}
          />
          <Field
            label="Payment Instructions"
            value={form.paymentInstructions}
            onChangeText={(v) => setField("paymentInstructions", v)}
            multiline
            numberOfLines={4}
          />
        </Section>

        <Pressable
          style={[styles.bottomSaveButton, saving && styles.disabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.bottomSaveButtonText}>
            {saving ? "Saving..." : "Save Company Branding"}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline = false,
  numberOfLines,
  keyboardType = "default",
  autoCapitalize = "sentences",
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  multiline?: boolean;
  numberOfLines?: number;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        numberOfLines={numberOfLines}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        style={[styles.input, multiline && styles.textArea]}
        placeholder={label}
        placeholderTextColor="#94A3B8"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  loadingWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    padding: 24,
  },
  loadingText: {
    fontSize: 16,
    color: "#334155",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginHorizontal: 10,
  },
  headerButton: {
    minWidth: 70,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
  },
  headerButtonText: {
    color: "#0F172A",
    fontWeight: "600",
  },
  saveButton: {
    backgroundColor: "#2563EB",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.7,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
  },
  previewCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  previewTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
  },
  previewText: {
    fontSize: 14,
    color: "#334155",
    marginBottom: 2,
  },
  previewSubtle: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 4,
  },
  colorRow: {
    flexDirection: "row",
    gap: 18,
    marginTop: 14,
  },
  colorChipWrap: {
    alignItems: "center",
  },
  colorChip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    marginBottom: 6,
  },
  colorLabel: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "600",
  },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 14,
  },
  fieldWrap: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#0F172A",
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  bottomSaveButton: {
    backgroundColor: "#2563EB",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  bottomSaveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});