import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft, Save, Lock } from "lucide-react-native";

import {
  loadEstimatingSettings,
  saveEstimatingSettings,
  getDefaultEstimatingSettings,
  type EstimatingSettings,
} from "@/lib/estimatingSettings";
import { getCurrentCompanyId } from "@/lib/customers";

// Simple guard to check if user can access settings
const checkIsOwner = async (): Promise<boolean> => {
  try {
    const companyId = await getCurrentCompanyId();
    return !!companyId;
  } catch (error) {
    return false;
  }
};

export default function EstimatingSettingsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState < boolean | null > (null);

  const [settings, setSettings] = useState < EstimatingSettings > (
    getDefaultEstimatingSettings()
  );

  useEffect(() => {
    const init = async () => {
      const authorized = await checkIsOwner();
      setIsAuthorized(authorized);

      if (authorized) {
        try {
          const loadedSettings = await loadEstimatingSettings();
          setSettings(loadedSettings);
        } catch (error) {
          console.error("Failed to load settings", error);
        }
      }

      setLoading(false);
    };

    init();
  }, []);

  const goToOwnerDashboard = () => {
    router.replace("/(tabs)");
  };

  const handleBack = () => {
    goToOwnerDashboard();
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      const sanitizedSettings: EstimatingSettings = {
        wall_rate_per_sqft: Number(settings.wall_rate_per_sqft) || 0,
        ceiling_rate_per_sqft: Number(settings.ceiling_rate_per_sqft) || 0,
        swing_door_rate_each: Number(settings.swing_door_rate_each) || 0,
        bifold_door_rate_each: Number(settings.bifold_door_rate_each) || 0,
        pocket_door_rate_each: Number(settings.pocket_door_rate_each) || 0,
        window_rate_each: Number(settings.window_rate_each) || 0,
        baseboard_rate_per_lf: Number(settings.baseboard_rate_per_lf) || 0,
        crown_molding_rate_per_lf:
          Number(settings.crown_molding_rate_per_lf) || 0,
        window_casing_rate_each: Number(settings.window_casing_rate_each) || 0,
        door_casing_rate_each: Number(settings.door_casing_rate_each) || 0,
        wall_paint_cost_per_gallon:
          Number(settings.wall_paint_cost_per_gallon) || 0,
        ceiling_paint_cost_per_gallon:
          Number(settings.ceiling_paint_cost_per_gallon) || 0,
        door_paint_cost_per_quart:
          Number(settings.door_paint_cost_per_quart) || 0,
        window_paint_cost_per_quart:
          Number(settings.window_paint_cost_per_quart) || 0,
        trim_paint_cost_per_quart:
          Number(settings.trim_paint_cost_per_quart) || 0,
        wall_coverage_per_gallon:
          Number(settings.wall_coverage_per_gallon) || 0,
        ceiling_coverage_per_gallon:
          Number(settings.ceiling_coverage_per_gallon) || 0,
        door_coverage_per_quart:
          Number(settings.door_coverage_per_quart) || 0,
        window_coverage_per_quart:
          Number(settings.window_coverage_per_quart) || 0,
        trim_coverage_per_quart:
          Number(settings.trim_coverage_per_quart) || 0,
      };

      await saveEstimatingSettings(sanitizedSettings);
      setSettings(sanitizedSettings);

      Alert.alert("Saved", "Estimating settings saved successfully.", [
        {
          text: "OK",
          onPress: () => goToOwnerDashboard(),
        },
      ]);
    } catch (error) {
      console.error("Error saving settings:", error);
      Alert.alert("Error", "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  function updateSetting(key: keyof EstimatingSettings, value: string) {
    const numValue = parseFloat(value);

    setSettings((prev) => ({
      ...prev,
      [key]: isNaN(numValue) ? 0 : numValue,
    }));
  }

  const renderInput = (label: string, key: keyof EstimatingSettings) => (
    <View style={{ marginBottom: 12 }}>
      <Text
        style={{
          color: "#111827",
          fontWeight: "600",
          marginBottom: 8,
          fontSize: 14,
        }}
      >
        {label}
      </Text>

      <TextInput
        value={String(settings[key])}
        onChangeText={(text) => updateSetting(key, text)}
        placeholder="0.00"
        placeholderTextColor="#9ca3af"
        keyboardType="decimal-pad"
        style={{
          backgroundColor: "#ffffff",
          borderWidth: 1,
          borderColor: "#d1d5db",
          borderRadius: 10,
          padding: 12,
          color: "#111827",
          fontSize: 16,
        }}
      />
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#ffffff",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  if (isAuthorized === false) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#ffffff",
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 24,
        }}
      >
        <Lock size={48} color="#ef4444" style={{ marginBottom: 16 }} />

        <Text
          style={{
            color: "#111827",
            fontSize: 20,
            fontWeight: "700",
            marginBottom: 8,
          }}
        >
          Access Denied
        </Text>

        <Text
          style={{
            color: "#6b7280",
            fontSize: 16,
            textAlign: "center",
            marginBottom: 24,
          }}
        >
          You do not have permission to access estimating settings.
        </Text>

        <TouchableOpacity
          onPress={handleBack}
          style={{
            backgroundColor: "#2563eb",
            borderRadius: 10,
            paddingHorizontal: 24,
            paddingVertical: 14,
          }}
        >
          <Text style={{ color: "#ffffff", fontWeight: "700" }}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <View
        style={{
          paddingHorizontal: 24,
          paddingVertical: 16,
          borderBottomWidth: 1,
          borderBottomColor: "#e5e7eb",
          backgroundColor: "#ffffff",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <TouchableOpacity
          onPress={handleBack}
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 8,
            paddingRight: 12,
          }}
        >
          <ArrowLeft size={20} color="#111827" />
          <Text style={{ marginLeft: 8, color: "#111827", fontWeight: "600" }}>
            Back
          </Text>
        </TouchableOpacity>

        <Text style={{ fontSize: 22, fontWeight: "700", color: "#111827" }}>
          Estimating Settings
        </Text>

        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: saving ? "#93c5fd" : "#2563eb",
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 10,
          }}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Save size={18} color="#ffffff" />
              <Text
                style={{
                  marginLeft: 8,
                  color: "#ffffff",
                  fontWeight: "700",
                }}
              >
                Save
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 24, paddingBottom: 48 }}
      >
        <View
          style={{
            backgroundColor: "#ffffff",
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 14,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <Text
            style={{
              fontSize: 18,
              fontWeight: "700",
              color: "#111827",
              marginBottom: 16,
            }}
          >
            Labor Rates
          </Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              {renderInput("Wall Rate ($/sqft)", "wall_rate_per_sqft")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput("Ceiling Rate ($/sqft)", "ceiling_rate_per_sqft")}
            </View>
          </View>

          <Text
            style={{
              color: "#6b7280",
              fontSize: 14,
              fontWeight: "600",
              marginTop: 8,
              marginBottom: 8,
            }}
          >
            Door Rates (Each)
          </Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              {renderInput("Swing Door", "swing_door_rate_each")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput("Bifold Door", "bifold_door_rate_each")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput("Pocket Door", "pocket_door_rate_each")}
            </View>
          </View>

          <View style={{ marginTop: 12 }}>
            {renderInput("Window Rate (Each)", "window_rate_each")}
          </View>

          <Text
            style={{
              color: "#6b7280",
              fontSize: 14,
              fontWeight: "600",
              marginTop: 8,
              marginBottom: 8,
            }}
          >
            Trim Rates
          </Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              {renderInput("Baseboard ($/lf)", "baseboard_rate_per_lf")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput(
                "Crown Molding ($/lf)",
                "crown_molding_rate_per_lf"
              )}
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
            <View style={{ flex: 1 }}>
              {renderInput("Window Casing", "window_casing_rate_each")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput("Door Casing", "door_casing_rate_each")}
            </View>
          </View>
        </View>

        <View
          style={{
            backgroundColor: "#ffffff",
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 14,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <Text
            style={{
              fontSize: 18,
              fontWeight: "700",
              color: "#111827",
              marginBottom: 16,
            }}
          >
            Paint Material Costs
          </Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              {renderInput("Wall Paint ($/gal)", "wall_paint_cost_per_gallon")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput(
                "Ceiling Paint ($/gal)",
                "ceiling_paint_cost_per_gallon"
              )}
            </View>
          </View>

          <Text
            style={{
              color: "#6b7280",
              fontSize: 14,
              fontWeight: "600",
              marginTop: 8,
              marginBottom: 8,
            }}
          >
            Trim Paint Costs ($/qt)
          </Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              {renderInput("Door Paint", "door_paint_cost_per_quart")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput("Window Paint", "window_paint_cost_per_quart")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput("Trim Paint", "trim_paint_cost_per_quart")}
            </View>
          </View>
        </View>

        <View
          style={{
            backgroundColor: "#ffffff",
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 14,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <Text
            style={{
              fontSize: 18,
              fontWeight: "700",
              color: "#111827",
              marginBottom: 16,
            }}
          >
            Coverage Rates
          </Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              {renderInput(
                "Wall Coverage (sqft/gal)",
                "wall_coverage_per_gallon"
              )}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput(
                "Ceiling Coverage (sqft/gal)",
                "ceiling_coverage_per_gallon"
              )}
            </View>
          </View>

          <Text
            style={{
              color: "#6b7280",
              fontSize: 14,
              fontWeight: "600",
              marginTop: 8,
              marginBottom: 8,
            }}
          >
            Trim Coverage (sqft/qt)
          </Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              {renderInput("Door Coverage", "door_coverage_per_quart")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput("Window Coverage", "window_coverage_per_quart")}
            </View>
            <View style={{ flex: 1 }}>
              {renderInput("Trim Coverage", "trim_coverage_per_quart")}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}