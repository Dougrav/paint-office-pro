import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";

type CompanyBranding = {
  id: string;
  companyId: string;
  companyName: string;
  ownerName: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  primaryColor: string;
  accentColor: string;
  logoText: string;
  logoUri: string;
  createdAt: string;
  updatedAt: string;
};

const DEFAULT_PRIMARY = "#0F172A";
const DEFAULT_ACCENT = "#16A34A";

function makeId() {
  return `company_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getInitials(companyName: string) {
  const words = String(companyName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "PO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

export default function OwnerCreateScreen() {
  const router = useRouter();

  const [companyName, setCompanyName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateValue, setStateValue] = useState("");
  const [zip, setZip] = useState("");
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_PRIMARY);
  const [accentColor, setAccentColor] = useState(DEFAULT_ACCENT);
  const [logoUri, setLogoUri] = useState("");
  const [saving, setSaving] = useState(false);

  const logoText = useMemo(() => getInitials(companyName), [companyName]);

  const loadExisting = useCallback(async () => {
    try {
      const existingRaw =
        (await AsyncStorage.getItem("@owner_company")) ||
        (await AsyncStorage.getItem("@company_branding")) ||
        (await AsyncStorage.getItem("@app_company")) ||
        (await AsyncStorage.getItem("@company_profile")) ||
        (await AsyncStorage.getItem("@branding_settings"));

      if (!existingRaw) return;

      const existing = JSON.parse(existingRaw);

      setCompanyName(String(existing.companyName || existing.name || ""));
      setOwnerName(String(existing.ownerName || ""));
      setEmail(String(existing.email || ""));
      setPhone(String(existing.phone || ""));
      setWebsite(String(existing.website || ""));
      setAddress(String(existing.address || ""));
      setCity(String(existing.city || ""));
      setStateValue(String(existing.state || ""));
      setZip(String(existing.zip || ""));
      setPrimaryColor(String(existing.primaryColor || DEFAULT_PRIMARY));
      setAccentColor(String(existing.accentColor || DEFAULT_ACCENT));
      setLogoUri(String(existing.logoUri || ""));
    } catch (error) {
      console.error("Error loading company settings:", error);
    }
  }, []);

  useEffect(() => {
    loadExisting();
  }, [loadExisting]);

  const pickLogo = useCallback(async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission needed",
          "Please allow photo library access so you can upload a logo."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      setLogoUri(result.assets[0].uri || "");
    } catch (error) {
      console.error("Error picking logo:", error);
      Alert.alert("Upload failed", "Unable to select logo image.");
    }
  }, []);

  const removeLogo = useCallback(() => {
    setLogoUri("");
  }, []);

  const saveCompany = useCallback(async () => {
    const trimmedCompanyName = companyName.trim();
    const trimmedOwnerName = ownerName.trim();

    if (!trimmedCompanyName) {
      Alert.alert("Missing company name", "Please enter the company name.");
      return;
    }

    if (!trimmedOwnerName) {
      Alert.alert("Missing owner name", "Please enter the owner name.");
      return;
    }

    try {
      setSaving(true);

      const existingRaw =
        (await AsyncStorage.getItem("@owner_company")) ||
        (await AsyncStorage.getItem("@company_branding")) ||
        (await AsyncStorage.getItem("@app_company")) ||
        (await AsyncStorage.getItem("@company_profile")) ||
        (await AsyncStorage.getItem("@branding_settings"));

      let existingId = "";
      let existingCompanyId = "";
      let existingCreatedAt = "";

      if (existingRaw) {
        try {
          const existing = JSON.parse(existingRaw);
          existingId = String(existing.id || "");
          existingCompanyId = String(existing.companyId || existing.company_id || "");
          existingCreatedAt = String(existing.createdAt || "");
        } catch {
          // ignore malformed stored data
        }
      }

      const now = new Date().toISOString();
      const companyId = existingCompanyId || existingId || makeId();

      const payload: CompanyBranding = {
        id: existingId || companyId,
        companyId,
        companyName: trimmedCompanyName,
        ownerName: trimmedOwnerName,
        email: email.trim(),
        phone: phone.trim(),
        website: website.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateValue.trim(),
        zip: zip.trim(),
        primaryColor: primaryColor.trim() || DEFAULT_PRIMARY,
        accentColor: accentColor.trim() || DEFAULT_ACCENT,
        logoText,
        logoUri: logoUri.trim(),
        createdAt: existingCreatedAt || now,
        updatedAt: now,
      };

      const payloadString = JSON.stringify(payload);

      await AsyncStorage.multiSet([
        ["@owner_company", payloadString],
        ["@company_branding", payloadString],
        ["@app_company", payloadString],
        ["@company_profile", payloadString],
        ["@branding_settings", payloadString],
        ["@current_company_id", companyId],
      ]);

      Alert.alert("Saved", "Company settings saved successfully.", [
        {
          text: "OK",
          onPress: () => router.replace("/"),
        },
      ]);
    } catch (error) {
      console.error("Error saving company settings:", error);
      Alert.alert("Save failed", "The company record could not be saved.");
    } finally {
      setSaving(false);
    }
  }, [
    accentColor,
    address,
    city,
    companyName,
    email,
    logoText,
    logoUri,
    ownerName,
    phone,
    primaryColor,
    router,
    stateValue,
    website,
    zip,
  ]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable
        onPress={() => router.replace("/")}
        style={styles.dashboardBackButton}
      >
        <Ionicons name="arrow-back" size={22} color="#0F172A" />
        <Text style={styles.dashboardBackText}>Dashboard</Text>
      </Pressable>

      <Text style={styles.title}>Company Settings</Text>
      <Text style={styles.subtitle}>
        Set up your owner account, company branding, and logo upload.
      </Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Branding</Text>

        <View style={styles.logoRow}>
          <View
            style={[
              styles.logoPreview,
              { borderColor: accentColor || DEFAULT_ACCENT },
            ]}
          >
            {logoUri ? (
              <Image source={{ uri: logoUri }} style={styles.logoImage} />
            ) : (
              <Text
                style={[
                  styles.logoPreviewText,
                  { color: accentColor || DEFAULT_ACCENT },
                ]}
              >
                {logoText}
              </Text>
            )}
          </View>

          <View style={styles.logoActions}>
            <TouchableOpacity style={styles.uploadButton} onPress={pickLogo}>
              <Text style={styles.uploadButtonText}>
                {logoUri ? "Replace Logo" : "Upload Logo"}
              </Text>
            </TouchableOpacity>

            {logoUri ? (
              <TouchableOpacity style={styles.removeButton} onPress={removeLogo}>
                <Text style={styles.removeButtonText}>Remove Logo</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <Text style={styles.helper}>
          The logo is now selected from your device instead of using a URL.
        </Text>

        <Text style={styles.label}>Primary Color</Text>
        <TextInput
          value={primaryColor}
          onChangeText={setPrimaryColor}
          placeholder="#0F172A"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          autoCapitalize="none"
        />

        <Text style={styles.label}>Accent Color</Text>
        <TextInput
          value={accentColor}
          onChangeText={setAccentColor}
          placeholder="#16A34A"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          autoCapitalize="none"
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Company Info</Text>

        <Text style={styles.label}>Company Name</Text>
        <TextInput
          value={companyName}
          onChangeText={setCompanyName}
          placeholder="Paint Office Pro"
          placeholderTextColor="#94A3B8"
          style={styles.input}
        />

        <Text style={styles.label}>Owner Name</Text>
        <TextInput
          value={ownerName}
          onChangeText={setOwnerName}
          placeholder="Doug Ravish"
          placeholderTextColor="#94A3B8"
          style={styles.input}
        />

        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="name@company.com"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <Text style={styles.label}>Phone</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="574-000-0000"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          keyboardType="phone-pad"
        />

        <Text style={styles.label}>Website</Text>
        <TextInput
          value={website}
          onChangeText={setWebsite}
          placeholder="https://yourcompany.com"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          autoCapitalize="none"
        />

        <Text style={styles.label}>Address</Text>
        <TextInput
          value={address}
          onChangeText={setAddress}
          placeholder="123 Main St"
          placeholderTextColor="#94A3B8"
          style={styles.input}
        />

        <Text style={styles.label}>City</Text>
        <TextInput
          value={city}
          onChangeText={setCity}
          placeholder="Goshen"
          placeholderTextColor="#94A3B8"
          style={styles.input}
        />

        <Text style={styles.label}>State</Text>
        <TextInput
          value={stateValue}
          onChangeText={setStateValue}
          placeholder="IN"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          autoCapitalize="characters"
        />

        <Text style={styles.label}>ZIP</Text>
        <TextInput
          value={zip}
          onChangeText={setZip}
          placeholder="46526"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          keyboardType="number-pad"
        />
      </View>

      <TouchableOpacity
        style={[styles.saveButton, saving && styles.saveButtonDisabled]}
        onPress={saveCompany}
        disabled={saving}
      >
        <Text style={styles.saveButtonText}>
          {saving ? "Saving..." : "Save Company Settings"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  dashboardBackButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 10,
    paddingVertical: 6,
    paddingRight: 10,
  },
  dashboardBackText: {
    marginLeft: 4,
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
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
    marginBottom: 18,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: "#FFFFFF",
    fontSize: 15,
    color: "#0F172A",
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  logoPreview: {
    width: 92,
    height: 92,
    borderRadius: 18,
    borderWidth: 2,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoImage: {
    width: "100%",
    height: "100%",
  },
  logoPreviewText: {
    fontSize: 28,
    fontWeight: "800",
  },
  logoActions: {
    flex: 1,
    marginLeft: 14,
  },
  uploadButton: {
    backgroundColor: "#0F172A",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  removeButton: {
    marginTop: 10,
    backgroundColor: "#F1F5F9",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  removeButtonText: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "700",
  },
  helper: {
    fontSize: 13,
    lineHeight: 18,
    color: "#64748B",
  },
  saveButton: {
    height: 54,
    borderRadius: 16,
    backgroundColor: "#16A34A",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});