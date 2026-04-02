import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  loadCustomers,
  getCustomerDefaultAddressLine,
  getCustomerDefaultPhoneLine,
  getCustomerDefaultEmailLine,
  type Customer,
} from "@/lib/customers";
import {
  saveWorkOrder,
  loadWorkOrders,
  type WorkOrder,
  type WorkOrderStatus,
} from "@/lib/workOrders";

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function isISODate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").trim());
}

function isTime24(value: string) {
  return /^\d{2}:\d{2}$/.test(String(value || "").trim());
}

function toISODate(value: string) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (isISODate(text)) return text;

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return "";

  return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(
    parsed.getDate()
  )}`;
}

function to24HourTime(value: string) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (isTime24(text)) return text;

  const normalized = text.toUpperCase();
  const match = normalized.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (!match) return "";

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3];

  if (meridiem === "AM" && hour === 12) hour = 0;
  if (meridiem === "PM" && hour !== 12) hour += 12;

  return `${pad2(hour)}:${pad2(minute)}`;
}

function formatDisplayDateFromISO(isoDate: string) {
  if (!isoDate || !isISODate(isoDate)) return "";
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;

  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatDisplayTimeFrom24(time24: string) {
  if (!time24 || !isTime24(time24)) return "";

  const [hourText, minuteText] = time24.split(":");
  let hour = Number(hourText);
  const minute = Number(minuteText);
  const meridiem = hour >= 12 ? "PM" : "AM";

  hour = hour % 12;
  if (hour === 0) hour = 12;

  return `${hour}:${pad2(minute)} ${meridiem}`;
}

function buildLegacyScheduledDate(
  scheduledDateISO: string,
  scheduledTime: string
) {
  const dateText = formatDisplayDateFromISO(scheduledDateISO);
  const timeText = formatDisplayTimeFrom24(scheduledTime);

  if (!dateText) return "Not scheduled";
  if (!timeText) return dateText;

  return `${dateText}, ${timeText}`;
}

export default function CreateWorkOrderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    customerId?: string | string[];
    customerName?: string | string[];
  }>();

  const customerIdParam = Array.isArray(params.customerId)
    ? params.customerId[0]
    : params.customerId;

  const isCustomerLocked = !!customerIdParam;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerId, setCustomerId] = useState(
    customerIdParam ? String(customerIdParam) : ""
  );
  const [customerName, setCustomerName] = useState("");

  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<WorkOrderStatus>("pending");

  // New schedule fields
  const [scheduledDateISO, setScheduledDateISO] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");

  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [estimatedHours, setEstimatedHours] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedPackage, setSelectedPackage] = useState("");
  const [total, setTotal] = useState("");

  const [assignedToName, setAssignedToName] = useState("Unassigned");
  const [assignedToId, setAssignedToId] = useState("");
  const [assignedToRole, setAssignedToRole] = useState<
    "" | "office" | "employee" | "subcontractor"
  >("");

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const loaded = await loadCustomers();
        if (!mounted) return;

        const safe = Array.isArray(loaded) ? loaded : [];
        setCustomers(safe);

        if (customerIdParam) {
          const selected = safe.find(
            (c) => String(c.id) === String(customerIdParam)
          );
          if (selected) {
            setCustomerId(String(selected.id));
            setCustomerName(selected.name || "");
            setLocation(getCustomerDefaultAddressLine(selected) || "");
            setPhone(getCustomerDefaultPhoneLine(selected) || "");
            setEmail(getCustomerDefaultEmailLine(selected) || "");
          }
        }
      } catch (error) {
        console.error("Failed to load create work order screen:", error);
        Alert.alert("Error", "Failed to load customers.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    init();

    return () => {
      mounted = false;
    };
  }, [customerIdParam]);

  const availableCustomers = useMemo(() => {
    return [...customers].sort((a, b) =>
      (a.name || "").localeCompare(b.name || "")
    );
  }, [customers]);

  const selectedCustomer = useMemo(() => {
    return (
      availableCustomers.find((c) => String(c.id) === String(customerId)) || null
    );
  }, [availableCustomers, customerId]);

  const schedulePreview = useMemo(() => {
    return buildLegacyScheduledDate(scheduledDateISO, scheduledTime);
  }, [scheduledDateISO, scheduledTime]);

  const handleSelectCustomer = (nextId: string) => {
    setCustomerId(nextId);

    const selected = availableCustomers.find(
      (c) => String(c.id) === String(nextId)
    );
    if (!selected) {
      setCustomerName("");
      setLocation("");
      setPhone("");
      setEmail("");
      return;
    }

    setCustomerName(selected.name || "");
    setLocation(getCustomerDefaultAddressLine(selected) || "");
    setPhone(getCustomerDefaultPhoneLine(selected) || "");
    setEmail(getCustomerDefaultEmailLine(selected) || "");
  };

  const handleBack = () => {
    if (customerIdParam) {
      router.push({
        pathname: "/work-orders",
        params: {
          customerId: String(customerIdParam),
          customerName: customerName || "",
          refresh: String(Date.now()),
        },
      });
      return;
    }

    router.push({
      pathname: "/work-orders",
      params: { refresh: String(Date.now()) },
    });
  };

  const handleSave = async () => {
    try {
      const finalCustomerId = customerId.trim();
      const finalCustomerName = customerName.trim();

      if (!finalCustomerName) {
        Alert.alert("Missing Customer", "Please select or enter a customer.");
        return;
      }

      if (!description.trim()) {
        Alert.alert(
          "Missing Description",
          "Please enter a work order description."
        );
        return;
      }

      const normalizedDateISO = toISODate(scheduledDateISO);
      const normalizedTime = to24HourTime(scheduledTime);

      if (scheduledDateISO.trim() && !normalizedDateISO) {
        Alert.alert(
          "Invalid Date",
          "Enter scheduled date as YYYY-MM-DD or a date your device can understand."
        );
        return;
      }

      if (scheduledTime.trim() && !normalizedTime) {
        Alert.alert(
          "Invalid Time",
          "Enter scheduled time as HH:MM in 24-hour format or like 9:00 AM."
        );
        return;
      }

      if (normalizedTime && !normalizedDateISO) {
        Alert.alert(
          "Missing Date",
          "Please enter a scheduled date if you enter a scheduled time."
        );
        return;
      }

      setSaving(true);

      const saved: WorkOrder = await saveWorkOrder({
        estimate_id: undefined,
        customer_id: finalCustomerId || undefined,
        workOrderNumber: "",
        customerName: finalCustomerName,
        status,
        scheduledDate: buildLegacyScheduledDate(normalizedDateISO, normalizedTime),
        scheduledDateISO: normalizedDateISO,
        scheduledTime: normalizedTime,
        assignedTo: assignedToName.trim() || "Unassigned",
        assignedToId: assignedToId.trim(),
        assignedToName: assignedToName.trim() || "Unassigned",
        assignedToRole: assignedToRole || undefined,
        description: description.trim(),
        notes: notes.trim(),
        location: location.trim(),
        phone: phone.trim(),
        email: email.trim(),
        estimatedHours: estimatedHours.trim(),
        selectedPackage: selectedPackage.trim(),
        total: total.trim(),
      });

      const reloaded = await loadWorkOrders();
      const found = reloaded.find((item) => item.id === saved.id);

      if (!found) {
        Alert.alert(
          "Saved but not visible",
          "The work order was written, but it did not come back in the reloaded list. That usually means a storage or company filter mismatch."
        );
        return;
      }

      router.replace({
        pathname: "/work-orders",
        params: {
          refresh: String(Date.now()),
          ...(finalCustomerId
            ? {
                customerId: finalCustomerId,
                customerName: finalCustomerName,
              }
            : {}),
        },
      });
    } catch (error: any) {
      console.error("Error saving work order:", error);
      Alert.alert(
        "Save Failed",
        error?.message || "There was a problem creating the work order."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={handleBack} style={styles.backButton}>
              <Text style={styles.backButtonText}>←</Text>
            </TouchableOpacity>

            <View style={styles.headerTextWrap}>
              <Text style={styles.title}>Create Work Order</Text>
              <Text style={styles.subtitle}>
                {isCustomerLocked
                  ? `Creating for ${customerName || "selected customer"}`
                  : "Fill out the work order and save."}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Customer</Text>

            {isCustomerLocked ? (
              <View style={[styles.input, styles.lockedInput]}>
                <Text style={styles.lockedMainText}>
                  {customerName || selectedCustomer?.name || "Selected Customer"}
                </Text>
                <Text style={styles.lockedSubText}>
                  Customer locked from customer detail screen
                </Text>
              </View>
            ) : (
              <>
                <FieldLabel text="Select Customer *" />
                <ScrollView
                  style={styles.customerList}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                >
                  {availableCustomers.map((customer) => {
                    const selected = String(customer.id) === String(customerId);
                    return (
                      <TouchableOpacity
                        key={customer.id}
                        onPress={() => handleSelectCustomer(String(customer.id))}
                        style={[
                          styles.customerItem,
                          selected && styles.customerItemSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.customerItemText,
                            selected && styles.customerItemTextSelected,
                          ]}
                        >
                          {customer.name || "Unnamed Customer"}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <FieldLabel text="Customer Name *" />
            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              style={[styles.input, isCustomerLocked && styles.lockedInput]}
              editable={!isCustomerLocked}
              placeholder="Customer name"
              placeholderTextColor="#777"
            />

            <FieldLabel text="Address" />
            <TextInput
              value={location}
              onChangeText={setLocation}
              style={styles.input}
              placeholder="Address"
              placeholderTextColor="#777"
            />

            <FieldLabel text="Phone" />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              style={styles.input}
              placeholder="Phone"
              placeholderTextColor="#777"
              keyboardType="phone-pad"
            />

            <FieldLabel text="Email" />
            <TextInput
              value={email}
              onChangeText={setEmail}
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#777"
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Work Order Details</Text>

            <FieldLabel text="Description *" />
            <TextInput
              value={description}
              onChangeText={setDescription}
              style={[styles.input, styles.textArea]}
              placeholder="Describe the work to be done"
              placeholderTextColor="#777"
              multiline
            />

            <FieldLabel text="Status" />
            <View style={styles.statusRow}>
              {(
                ["pending", "scheduled", "in-progress", "completed", "declined"] as WorkOrderStatus[]
              ).map((item) => {
                const selected = status === item;
                return (
                  <TouchableOpacity
                    key={item}
                    onPress={() => setStatus(item)}
                    style={[
                      styles.statusChip,
                      selected && styles.statusChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        selected && styles.statusChipTextSelected,
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <FieldLabel text="Scheduled Date (YYYY-MM-DD)" />
            <TextInput
              value={scheduledDateISO}
              onChangeText={setScheduledDateISO}
              style={styles.input}
              placeholder="2026-03-30"
              placeholderTextColor="#777"
              autoCapitalize="none"
            />

            <FieldLabel text="Scheduled Time (HH:MM or 9:00 AM)" />
            <TextInput
              value={scheduledTime}
              onChangeText={setScheduledTime}
              style={styles.input}
              placeholder="09:00 or 9:00 AM"
              placeholderTextColor="#777"
              autoCapitalize="characters"
            />

            <FieldLabel text="Schedule Preview" />
            <View style={[styles.input, styles.lockedInput]}>
              <Text style={styles.lockedMainText}>{schedulePreview}</Text>
              <Text style={styles.lockedSubText}>
                This is the display text that older screens still use.
              </Text>
            </View>

            <FieldLabel text="Estimated Hours" />
            <TextInput
              value={estimatedHours}
              onChangeText={setEstimatedHours}
              style={styles.input}
              placeholder="Example: 6"
              placeholderTextColor="#777"
              keyboardType="numeric"
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Assignment</Text>

            <FieldLabel text="Assigned To Name" />
            <TextInput
              value={assignedToName}
              onChangeText={setAssignedToName}
              style={styles.input}
              placeholder="Unassigned"
              placeholderTextColor="#777"
            />

            <FieldLabel text="Assigned To ID" />
            <TextInput
              value={assignedToId}
              onChangeText={setAssignedToId}
              style={styles.input}
              placeholder="Optional internal ID"
              placeholderTextColor="#777"
            />

            <FieldLabel text="Assigned To Role" />
            <View style={styles.statusRow}>
              {(["", "office", "employee", "subcontractor"] as const).map(
                (role) => {
                  const selected = assignedToRole === role;
                  return (
                    <TouchableOpacity
                      key={role || "none"}
                      onPress={() => setAssignedToRole(role)}
                      style={[
                        styles.statusChip,
                        selected && styles.statusChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusChipText,
                          selected && styles.statusChipTextSelected,
                        ]}
                      >
                        {role || "none"}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Pricing / Package</Text>

            <FieldLabel text="Selected Package" />
            <TextInput
              value={selectedPackage}
              onChangeText={setSelectedPackage}
              style={styles.input}
              placeholder="Basic / Standard / Premium"
              placeholderTextColor="#777"
            />

            <FieldLabel text="Total" />
            <TextInput
              value={total}
              onChangeText={setTotal}
              style={styles.input}
              placeholder="$1,250"
              placeholderTextColor="#777"
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              style={[styles.input, styles.textArea]}
              placeholder="Internal notes"
              placeholderTextColor="#777"
              multiline
            />
          </View>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handleBack}
              disabled={saving}
            >
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryButton, saving && styles.disabledButton]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.primaryButtonText}>
                {saving ? "Saving..." : "Save Work Order"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FieldLabel({ text }: { text: string }) {
  return <Text style={styles.label}>{text}</Text>;
}

const styles = {
  safe: {
    flex: 1,
    backgroundColor: "#f5f7fb",
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#333",
  },
  headerRow: {
    flexDirection: "row" as const,
    alignItems: "flex-start" as const,
    marginBottom: 16,
  },
  headerTextWrap: {
    flex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginRight: 12,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e3e8ef",
  },
  backButtonText: {
    fontSize: 22,
    color: "#111",
    fontWeight: "600" as const,
    marginTop: -2,
  },
  title: {
    fontSize: 28,
    fontWeight: "800" as const,
    color: "#111",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: "#555",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#e3e8ef",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700" as const,
    marginBottom: 12,
    color: "#111",
  },
  label: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#222",
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#cfd7e3",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: "#111",
  },
  lockedInput: {
    backgroundColor: "#f3f4f6",
  },
  lockedMainText: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#111",
  },
  lockedSubText: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },
  textArea: {
    minHeight: 96,
    textAlignVertical: "top" as const,
  },
  statusRow: {
    flexDirection: "row" as const,
    flexWrap: "wrap" as const,
    gap: 8,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#cfd7e3",
    backgroundColor: "#fff",
    marginRight: 8,
    marginBottom: 8,
  },
  statusChipSelected: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },
  statusChipText: {
    color: "#222",
    fontSize: 14,
    fontWeight: "600" as const,
    textTransform: "capitalize" as const,
  },
  statusChipTextSelected: {
    color: "#fff",
  },
  customerList: {
    maxHeight: 220,
    borderWidth: 1,
    borderColor: "#cfd7e3",
    borderRadius: 10,
    marginBottom: 10,
  },
  customerItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    backgroundColor: "#fff",
  },
  customerItemSelected: {
    backgroundColor: "#111827",
  },
  customerItemText: {
    fontSize: 16,
    color: "#111",
  },
  customerItemTextSelected: {
    color: "#fff",
  },
  buttonRow: {
    flexDirection: "row" as const,
    gap: 12,
    marginTop: 8,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: "#111827",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderWidth: 1,
    borderColor: "#cfd7e3",
  },
  secondaryButtonText: {
    color: "#111",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  disabledButton: {
    opacity: 0.6,
  },
};