import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  deleteChangeOrder,
  getChangeOrderById,
  type ChangeOrder,
  updateChangeOrder,
} from "@/lib/changeOrders";

function parseMoney(value: string): number {
  const cleaned = value.replace(/[^0-9.-]/g, "");
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoney(value: unknown) {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string"
      ? parseMoney(value)
      : 0;

  return `$${number.toFixed(2)}`;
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

function getStatusColors(status?: string) {
  switch (status) {
    case "approved":
    case "accepted":
      return {
        bg: "#d1fae5",
        border: "#a7f3d0",
        text: "#065f46",
      };
    case "rejected":
      return {
        bg: "#fee2e2",
        border: "#fecaca",
        text: "#991b1b",
      };
    case "void":
      return {
        bg: "#f1f5f9",
        border: "#e2e8f0",
        text: "#475569",
      };
    default:
      return {
        bg: "#eff6ff",
        border: "#bfdbfe",
        text: "#1d4ed8",
      };
  }
}

export default function ChangeOrderDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changeOrder, setChangeOrder] = useState<ChangeOrder | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [totalText, setTotalText] = useState("");
  const [status, setStatus] = useState("draft");

  const loadData = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      const found = await getChangeOrderById(String(id));

      if (!found) {
        setChangeOrder(null);
        return;
      }

      setChangeOrder(found);
      setTitle(found.title || "");
      setDescription(found.description || "");
      setTotalText(String(found.total ?? ""));
      setStatus(found.status || "draft");
    } catch (error) {
      console.error("Error loading change order:", error);
      setChangeOrder(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleSave = async () => {
    if (!changeOrder?.id) return;

    const total = parseMoney(totalText);

    if (!title.trim()) {
      Alert.alert("Title Required", "Please enter a change order title.");
      return;
    }

    if (total <= 0) {
      Alert.alert("Invalid Total", "Please enter a total greater than 0.");
      return;
    }

    try {
      setSaving(true);

      const updated = await updateChangeOrder(changeOrder.id, {
        title: title.trim(),
        description: description.trim(),
        total,
        status,
        approved: status === "approved" || status === "accepted",
      });

      if (!updated) {
        Alert.alert("Error", "Could not save change order.");
        return;
      }

      setChangeOrder(updated);
      setTitle(updated.title || "");
      setDescription(updated.description || "");
      setTotalText(String(updated.total ?? ""));
      setStatus(updated.status || "draft");

      Alert.alert("Saved", "Change order updated.");
    } catch (error) {
      console.error("Error saving change order:", error);
      Alert.alert("Error", "Could not save change order.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!changeOrder?.id) return;

    Alert.alert(
      "Delete Change Order",
      "Are you sure you want to delete this change order? This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const ok = await deleteChangeOrder(changeOrder.id);
              if (!ok) {
                Alert.alert("Error", "Could not delete change order.");
                return;
              }

              if (changeOrder.work_order_id) {
                router.replace(`/work-order/${changeOrder.work_order_id}`);
                return;
              }

              router.back();
            } catch (error) {
              console.error("Error deleting change order:", error);
              Alert.alert("Error", "Could not delete change order.");
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#f8fafc",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator />
        <Text style={{ marginTop: 12, color: "#64748b" }}>
          Loading change order...
        </Text>
      </SafeAreaView>
    );
  }

  if (!changeOrder) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#f8fafc",
          justifyContent: "center",
          alignItems: "center",
          padding: 24,
        }}
      >
        <Text
          style={{
            fontSize: 18,
            fontWeight: "700",
            color: "#0f172a",
            marginBottom: 8,
          }}
        >
          Change order not found
        </Text>

        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: "#2563eb", fontWeight: "700" }}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const statusColors = getStatusColors(status);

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
            {changeOrder.change_order_number || "Change Order"}
          </Text>

          <View
            style={{
              alignSelf: "flex-start",
              backgroundColor: statusColors.bg,
              borderColor: statusColors.border,
              borderWidth: 1,
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 5,
              marginBottom: 12,
            }}
          >
            <Text
              style={{
                color: statusColors.text,
                fontWeight: "700",
                textTransform: "uppercase",
              }}
            >
              {status}
            </Text>
          </View>

          <Text style={{ color: "#0f172a", marginBottom: 8 }}>
            <Text style={{ fontWeight: "600" }}>Work Order ID: </Text>
            {changeOrder.work_order_id || "Not linked"}
          </Text>

          <Text style={{ color: "#0f172a", marginBottom: 8 }}>
            <Text style={{ fontWeight: "600" }}>Customer ID: </Text>
            {changeOrder.customer_id || "Not linked"}
          </Text>

          <Text style={{ color: "#0f172a", marginBottom: 8 }}>
            <Text style={{ fontWeight: "600" }}>Created: </Text>
            {new Date(changeOrder.created_at).toLocaleString()}
          </Text>

          <Text style={{ color: "#0f172a" }}>
            <Text style={{ fontWeight: "600" }}>Current Total: </Text>
            {formatMoney(changeOrder.total)}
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
            Edit Change Order
          </Text>

          <Text style={{ color: "#475569", fontWeight: "600", marginBottom: 6 }}>
            Title
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Change order title"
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
              marginBottom: 14,
            }}
          />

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
            <StatusChip
              label="Void"
              value="void"
              selected={status === "void"}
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
            marginBottom: 12,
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

        <TouchableOpacity
          onPress={handleDelete}
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 14,
            paddingVertical: 16,
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#fecaca",
          }}
        >
          <Text style={{ color: "#b91c1c", fontWeight: "700", fontSize: 16 }}>
            Delete Change Order
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}