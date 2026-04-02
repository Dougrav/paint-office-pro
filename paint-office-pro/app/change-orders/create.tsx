import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { createChangeOrder } from "@/lib/changeOrders";

function parseMoney(value: string): number {
  const cleaned = value.replace(/[^0-9.-]/g, "");
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoneyInput(value: number): string {
  return value ? value.toFixed(2) : "";
}

function StatusChip({
  label,
  value,
  selected,
  onPress,
}: {
  label: string;
  value: string;
  selected: boolean;
  onPress: (value: string) => void;
}) {
  return (
    <TouchableOpacity
      onPress={() => onPress(value)}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? "#2563eb" : "#cbd5e1",
        backgroundColor: selected ? "#dbeafe" : "#ffffff",
        marginRight: 8,
        marginBottom: 8,
      }}
    >
      <Text
        style={{
          color: selected ? "#1d4ed8" : "#334155",
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export default function CreateChangeOrderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    work_order_id?: string | string[];
    customer_id?: string | string[];
  }>();

  const workOrderId = Array.isArray(params.work_order_id)
    ? params.work_order_id[0]
    : params.work_order_id || "";

  const customerId = Array.isArray(params.customer_id)
    ? params.customer_id[0]
    : params.customer_id || "";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [totalText, setTotalText] = useState("");
  const [status, setStatus] = useState("draft");
  const [saving, setSaving] = useState(false);

  const totalValue = useMemo(() => parseMoney(totalText), [totalText]);

  const handleSave = async () => {
    if (!workOrderId) {
      Alert.alert("Missing Work Order", "This change order is not linked to a work order.");
      return;
    }

    if (!title.trim()) {
      Alert.alert("Title Required", "Please enter a change order title.");
      return;
    }

    if (totalValue <= 0) {
      Alert.alert("Invalid Total", "Please enter a total greater than 0.");
      return;
    }

    try {
      setSaving(true);

      const created = await createChangeOrder({
        work_order_id: workOrderId,
        customer_id: customerId,
        title: title.trim(),
        description: description.trim(),
        total: totalValue,
        status,
        approved: status === "approved" || status === "accepted",
      });

      router.replace(`/change-orders/${created.id}`);
    } catch (error) {
      console.error("Error creating change order:", error);
      Alert.alert("Error", "Could not create change order.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 16 }}>
          <Text style={{ color: "#2563eb", fontWeight: "600", fontSize: 16 }}>
            ← Back
          </Text>
        </TouchableOpacity>

        <View
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 16,
            padding: 20,
            borderWidth: 1,
            borderColor: "#e2e8f0",
            marginBottom: 16,
          }}
        >
          <Text
            style={{
              fontSize: 24,
              fontWeight: "700",
              color: "#0f172a",
              marginBottom: 6,
            }}
          >
            New Change Order
          </Text>

          <Text style={{ color: "#64748b", lineHeight: 22 }}>
            Create a change order linked to this work order. Approved totals will flow back into the work order revised total.
          </Text>
        </View>

        <View
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 16,
            padding: 20,
            borderWidth: 1,
            borderColor: "#e2e8f0",
            marginBottom: 16,
          }}
        >
          <Text style={{ fontWeight: "700", fontSize: 18, color: "#0f172a", marginBottom: 12 }}>
            Linked Records
          </Text>

          <Text style={{ color: "#0f172a", marginBottom: 8 }}>
            <Text style={{ fontWeight: "600" }}>Work Order ID: </Text>
            {workOrderId || "Not linked"}
          </Text>

          <Text style={{ color: "#0f172a" }}>
            <Text style={{ fontWeight: "600" }}>Customer ID: </Text>
            {customerId || "Not linked"}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 16,
            padding: 20,
            borderWidth: 1,
            borderColor: "#e2e8f0",
            marginBottom: 16,
          }}
        >
          <Text style={{ fontWeight: "700", fontSize: 18, color: "#0f172a", marginBottom: 12 }}>
            Details
          </Text>

          <Text style={{ color: "#475569", fontWeight: "600", marginBottom: 6 }}>
            Title
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Example: Add extra wall repairs"
            placeholderTextColor="#94a3b8"
            style={{
              borderWidth: 1,
              borderColor: "#cbd5e1",
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              fontSize: 16,
              color: "#0f172a",
              backgroundColor: "#ffffff",
              marginBottom: 14,
            }}
          />

          <Text style={{ color: "#475569", fontWeight: "600", marginBottom: 6 }}>
            Description
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Describe the scope change"
            placeholderTextColor="#94a3b8"
            multiline
            textAlignVertical="top"
            style={{
              borderWidth: 1,
              borderColor: "#cbd5e1",
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              minHeight: 140,
              fontSize: 16,
              color: "#0f172a",
              backgroundColor: "#ffffff",
              marginBottom: 14,
            }}
          />

          <Text style={{ color: "#475569", fontWeight: "600", marginBottom: 6 }}>
            Total
          </Text>
          <TextInput
            value={totalText}
            onChangeText={setTotalText}
            placeholder="0.00"
            placeholderTextColor="#94a3b8"
            keyboardType="decimal-pad"
            style={{
              borderWidth: 1,
              borderColor: "#cbd5e1",
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              fontSize: 16,
              color: "#0f172a",
              backgroundColor: "#ffffff",
              marginBottom: 8,
            }}
          />

          <Text style={{ color: "#64748b", marginBottom: 14 }}>
            Parsed total: ${formatMoneyInput(totalValue)}
          </Text>

          <Text style={{ color: "#475569", fontWeight: "600", marginBottom: 8 }}>
            Status
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            <StatusChip
              label="Draft"
              value="draft"
              selected={status === "draft"}
              onPress={setStatus}
            />
            <StatusChip
              label="Pending"
              value="pending"
              selected={status === "pending"}
              onPress={setStatus}
            />
            <StatusChip
              label="Approved"
              value="approved"
              selected={status === "approved"}
              onPress={setStatus}
            />
            <StatusChip
              label="Rejected"
              value="rejected"
              selected={status === "rejected"}
              onPress={setStatus}
            />
          </View>
        </View>

        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          style={{
            backgroundColor: "#2563eb",
            borderRadius: 14,
            paddingVertical: 16,
            alignItems: "center",
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={{ color: "#ffffff", fontWeight: "700", fontSize: 16 }}>
              Save Change Order
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}