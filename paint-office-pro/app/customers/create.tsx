import React, { useState } from "react";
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
import { useRouter } from "expo-router";
import {
  saveCustomer,
  type CustomerAddress,
  type CustomerEmail,
  type CustomerPhone,
} from "@/lib/customers";

type EditablePhone = Omit<CustomerPhone, "id">;
type EditableEmail = Omit<CustomerEmail, "id">;
type EditableAddress = Omit<CustomerAddress, "id" | "type">;

const emptyBillingAddress = (): EditableAddress => ({
  label: "Billing",
  street1: "",
  street2: "",
  city: "",
  state: "",
  zip: "",
  notes: "",
  isDefault: true,
});

const emptyServiceAddress = (index: number): EditableAddress => ({
  label: `Service Address ${index + 1}`,
  street1: "",
  street2: "",
  city: "",
  state: "",
  zip: "",
  notes: "",
  isDefault: index === 0,
});

const emptyPhone = (index: number): EditablePhone => ({
  label: index === 0 ? "cell" : "other",
  number: "",
  isDefault: index === 0,
});

const emptyEmail = (index: number): EditableEmail => ({
  label: index === 0 ? "personal" : "other",
  email: "",
  isDefault: index === 0,
});

const buildAddressLine = (address: {
  street1?: string;
  street2?: string;
  city?: string;
  state?: string;
  zip?: string;
}) => {
  const line1 = [address.street1?.trim(), address.street2?.trim()]
    .filter(Boolean)
    .join(", ");

  const line2 = [address.city?.trim(), address.state?.trim(), address.zip?.trim()]
    .filter(Boolean)
    .join(", ");

  return [line1, line2].filter(Boolean).join(", ");
};

function ensureSingleDefaultPhone(phones: EditablePhone[]): EditablePhone[] {
  const cleaned = phones
    .map((phone) => ({
      ...phone,
      label: String(phone.label || "").trim() || "other",
      number: String(phone.number || "").trim(),
    }))
    .filter((phone) => phone.number);

  if (cleaned.length === 0) return [];

  let foundDefault = false;
  const normalized = cleaned.map((phone, index) => {
    if (phone.isDefault && !foundDefault) {
      foundDefault = true;
      return { ...phone, isDefault: true };
    }
    if (!foundDefault && index === 0) {
      return { ...phone, isDefault: true };
    }
    return { ...phone, isDefault: false };
  });

  return normalized;
}

function ensureSingleDefaultEmail(emails: EditableEmail[]): EditableEmail[] {
  const cleaned = emails
    .map((email) => ({
      ...email,
      label: String(email.label || "").trim() || "other",
      email: String(email.email || "").trim(),
    }))
    .filter((email) => email.email);

  if (cleaned.length === 0) return [];

  let foundDefault = false;
  const normalized = cleaned.map((email, index) => {
    if (email.isDefault && !foundDefault) {
      foundDefault = true;
      return { ...email, isDefault: true };
    }
    if (!foundDefault && index === 0) {
      return { ...email, isDefault: true };
    }
    return { ...email, isDefault: false };
  });

  return normalized;
}

export default function CustomerCreateScreen() {
  const router = useRouter();

  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");

  const [phones, setPhones] = useState<EditablePhone[]>([emptyPhone(0)]);
  const [emails, setEmails] = useState<EditableEmail[]>([emptyEmail(0)]);

  const [useBillingAsService, setUseBillingAsService] = useState(true);

  const [billingAddress, setBillingAddress] = useState<EditableAddress>(
    emptyBillingAddress()
  );

  const [serviceAddresses, setServiceAddresses] = useState<EditableAddress[]>([
    emptyServiceAddress(0),
  ]);

  const updateBilling = (field: keyof EditableAddress, value: string | boolean) => {
    setBillingAddress((prev) => ({ ...prev, [field]: value }));
  };

  const updatePhone = (
    index: number,
    field: keyof EditablePhone,
    value: string | boolean
  ) => {
    setPhones((prev) =>
      prev.map((phone, i) => (i === index ? { ...phone, [field]: value } : phone))
    );
  };

  const addPhone = () => {
    setPhones((prev) => [...prev, emptyPhone(prev.length)]);
  };

  const removePhone = (index: number) => {
    setPhones((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) return [emptyPhone(0)];
      if (!next.some((p) => p.isDefault)) next[0] = { ...next[0], isDefault: true };
      return next;
    });
  };

  const setDefaultPhone = (index: number) => {
    setPhones((prev) =>
      prev.map((phone, i) => ({
        ...phone,
        isDefault: i === index,
      }))
    );
  };

  const updateEmail = (
    index: number,
    field: keyof EditableEmail,
    value: string | boolean
  ) => {
    setEmails((prev) =>
      prev.map((email, i) => (i === index ? { ...email, [field]: value } : email))
    );
  };

  const addEmail = () => {
    setEmails((prev) => [...prev, emptyEmail(prev.length)]);
  };

  const removeEmail = (index: number) => {
    setEmails((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) return [emptyEmail(0)];
      if (!next.some((e) => e.isDefault)) next[0] = { ...next[0], isDefault: true };
      return next;
    });
  };

  const setDefaultEmail = (index: number) => {
    setEmails((prev) =>
      prev.map((email, i) => ({
        ...email,
        isDefault: i === index,
      }))
    );
  };

  const updateServiceAddress = (
    index: number,
    field: keyof EditableAddress,
    value: string | boolean
  ) => {
    setServiceAddresses((prev) =>
      prev.map((addr, i) => {
        if (i !== index) return addr;
        return {
          ...addr,
          [field]: value,
        };
      })
    );
  };

  const addServiceAddress = () => {
    setServiceAddresses((prev) => [...prev, emptyServiceAddress(prev.length)]);
  };

  const removeServiceAddress = (index: number) => {
    setServiceAddresses((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length > 0 && !next.some((a) => a.isDefault)) {
        next[0] = { ...next[0], isDefault: true };
      }
      return next.length > 0 ? next : [emptyServiceAddress(0)];
    });
  };

  const setDefaultServiceAddress = (index: number) => {
    setServiceAddresses((prev) =>
      prev.map((addr, i) => ({
        ...addr,
        isDefault: i === index,
      }))
    );
  };

  const handleSave = async () => {
    try {
      if (!name.trim()) {
        Alert.alert("Missing Name", "Please enter the customer name.");
        return;
      }

      if (!billingAddress.street1.trim()) {
        Alert.alert(
          "Missing Billing Address",
          "Please enter at least the billing street address."
        );
        return;
      }

      if (!useBillingAsService) {
        const hasServiceAddress = serviceAddresses.some((addr) => addr.street1.trim());
        if (!hasServiceAddress) {
          Alert.alert(
            "Missing Service Address",
            "Please enter at least one service address or turn on Billing = Service."
          );
          return;
        }
      }

      setSaving(true);

      const normalizedPhones = ensureSingleDefaultPhone(phones);
      const normalizedEmails = ensureSingleDefaultEmail(emails);

      const phonePayload: CustomerPhone[] = normalizedPhones.map((phone, index) => ({
        id: `phone-${Date.now()}-${index}`,
        label: phone.label,
        number: phone.number,
        isDefault: !!phone.isDefault,
      }));

      const emailPayload: CustomerEmail[] = normalizedEmails.map((email, index) => ({
        id: `email-${Date.now()}-${index}`,
        label: email.label,
        email: email.email,
        isDefault: !!email.isDefault,
      }));

      const billingPayload: Omit<CustomerAddress, "id"> = {
        type: "billing",
        label: billingAddress.label?.trim() || "Billing",
        street1: billingAddress.street1.trim(),
        street2: billingAddress.street2?.trim() || "",
        city: billingAddress.city?.trim() || "",
        state: billingAddress.state?.trim() || "",
        zip: billingAddress.zip?.trim() || "",
        notes: billingAddress.notes?.trim() || "",
        isDefault: true,
      };

      const servicePayload: Omit<CustomerAddress, "id">[] = useBillingAsService
        ? [
            {
              type: "service",
              label: "Service Address 1",
              street1: billingAddress.street1.trim(),
              street2: billingAddress.street2?.trim() || "",
              city: billingAddress.city?.trim() || "",
              state: billingAddress.state?.trim() || "",
              zip: billingAddress.zip?.trim() || "",
              notes: billingAddress.notes?.trim() || "",
              isDefault: true,
            },
          ]
        : serviceAddresses
            .map((addr, index) => ({
              type: "service" as const,
              label: addr.label?.trim() || `Service Address ${index + 1}`,
              street1: addr.street1?.trim() || "",
              street2: addr.street2?.trim() || "",
              city: addr.city?.trim() || "",
              state: addr.state?.trim() || "",
              zip: addr.zip?.trim() || "",
              notes: addr.notes?.trim() || "",
              isDefault: !!addr.isDefault,
            }))
            .filter(
              (addr) =>
                addr.street1 ||
                addr.street2 ||
                addr.city ||
                addr.state ||
                addr.zip ||
                addr.notes
            );

      if (servicePayload.length > 0 && !servicePayload.some((addr) => addr.isDefault)) {
        servicePayload[0].isDefault = true;
      }

      const primaryPhone =
        phonePayload.find((p) => p.isDefault)?.number || phonePayload[0]?.number || "";

      const primaryEmail =
        emailPayload.find((e) => e.isDefault)?.email || emailPayload[0]?.email || "";

      const primaryAddressLine = buildAddressLine(billingPayload);

      await saveCustomer({
        name: name.trim(),
        phone: primaryPhone,
        email: primaryEmail,
        address: primaryAddressLine,
        phones: phonePayload,
        emails: emailPayload,
        addresses: [billingPayload, ...servicePayload],
        useBillingAsService,
        notes: notes.trim(),
      });

      router.replace({
        pathname: "/(tabs)/customers",
        params: { refresh: String(Date.now()) },
      });
    } catch (error: any) {
      console.error("Error saving customer:", error);
      Alert.alert("Save Failed", error?.message || "Failed to save customer.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Create Customer</Text>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Customer Info</Text>

            <Label text="Name *" />
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Customer name"
            />

            <Label text="Notes" />
            <TextInput
              style={[styles.input, styles.textArea]}
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Notes"
            />
          </View>

          <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Phone Numbers</Text>
              <TouchableOpacity style={styles.smallActionButton} onPress={addPhone}>
                <Text style={styles.smallActionButtonText}>Add Phone</Text>
              </TouchableOpacity>
            </View>

            {phones.map((phone, index) => (
              <View key={index} style={styles.subCard}>
                <View style={styles.subCardHeader}>
                  <Text style={styles.subCardTitle}>Phone {index + 1}</Text>

                  <View style={styles.subCardActions}>
                    <TouchableOpacity
                      style={[
                        styles.smallButton,
                        phone.isDefault && styles.smallButtonActive,
                      ]}
                      onPress={() => setDefaultPhone(index)}
                    >
                      <Text
                        style={[
                          styles.smallButtonText,
                          phone.isDefault && styles.smallButtonTextActive,
                        ]}
                      >
                        Default
                      </Text>
                    </TouchableOpacity>

                    {phones.length > 1 && (
                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => removePhone(index)}
                      >
                        <Text style={styles.deleteButtonText}>Remove</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <Label text="Type" />
                <TextInput
                  style={styles.input}
                  value={phone.label}
                  onChangeText={(text) => updatePhone(index, "label", text)}
                  placeholder="cell, work, home, other"
                />

                <Label text="Number" />
                <TextInput
                  style={styles.input}
                  value={phone.number}
                  onChangeText={(text) => updatePhone(index, "number", text)}
                  keyboardType="phone-pad"
                  placeholder="Phone number"
                />
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Email Addresses</Text>
              <TouchableOpacity style={styles.smallActionButton} onPress={addEmail}>
                <Text style={styles.smallActionButtonText}>Add Email</Text>
              </TouchableOpacity>
            </View>

            {emails.map((email, index) => (
              <View key={index} style={styles.subCard}>
                <View style={styles.subCardHeader}>
                  <Text style={styles.subCardTitle}>Email {index + 1}</Text>

                  <View style={styles.subCardActions}>
                    <TouchableOpacity
                      style={[
                        styles.smallButton,
                        email.isDefault && styles.smallButtonActive,
                      ]}
                      onPress={() => setDefaultEmail(index)}
                    >
                      <Text
                        style={[
                          styles.smallButtonText,
                          email.isDefault && styles.smallButtonTextActive,
                        ]}
                      >
                        Default
                      </Text>
                    </TouchableOpacity>

                    {emails.length > 1 && (
                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => removeEmail(index)}
                      >
                        <Text style={styles.deleteButtonText}>Remove</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <Label text="Type" />
                <TextInput
                  style={styles.input}
                  value={email.label}
                  onChangeText={(text) => updateEmail(index, "label", text)}
                  placeholder="personal, work, billing, other"
                />

                <Label text="Email" />
                <TextInput
                  style={styles.input}
                  value={email.email}
                  onChangeText={(text) => updateEmail(index, "email", text)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="Email address"
                />
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Billing Address</Text>
            <AddressFields value={billingAddress} onChange={updateBilling} />
          </View>

          <View style={styles.card}>
            <View style={styles.switchRow}>
              <Text style={styles.sectionTitle}>Service Addresses</Text>
              <View style={styles.switchWrap}>
                <Text style={styles.switchLabel}>Billing = Service</Text>
                <Switch
                  value={useBillingAsService}
                  onValueChange={setUseBillingAsService}
                />
              </View>
            </View>

            {useBillingAsService ? (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>
                  The billing address will also be used as the service address.
                </Text>
              </View>
            ) : (
              <>
                {serviceAddresses.map((addr, index) => (
                  <View key={index} style={styles.subCard}>
                    <View style={styles.subCardHeader}>
                      <Text style={styles.subCardTitle}>
                        {addr.label || `Service Address ${index + 1}`}
                      </Text>

                      <View style={styles.subCardActions}>
                        <TouchableOpacity
                          style={[
                            styles.smallButton,
                            addr.isDefault && styles.smallButtonActive,
                          ]}
                          onPress={() => setDefaultServiceAddress(index)}
                        >
                          <Text
                            style={[
                              styles.smallButtonText,
                              addr.isDefault && styles.smallButtonTextActive,
                            ]}
                          >
                            Default
                          </Text>
                        </TouchableOpacity>

                        {serviceAddresses.length > 1 && (
                          <TouchableOpacity
                            style={styles.deleteButton}
                            onPress={() => removeServiceAddress(index)}
                          >
                            <Text style={styles.deleteButtonText}>Remove</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    <AddressFields
                      value={addr}
                      onChange={(field, value) =>
                        updateServiceAddress(index, field as keyof EditableAddress, value)
                      }
                    />
                  </View>
                ))}

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={addServiceAddress}
                >
                  <Text style={styles.secondaryButtonText}>+ Add Service Address</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => router.replace("/(tabs)/customers")}
              disabled={saving}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryButton, saving && styles.disabledButton]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.primaryButtonText}>
                {saving ? "Saving..." : "Save Customer"}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Label({ text }: { text: string }) {
  return <Text style={styles.label}>{text}</Text>;
}

function AddressFields({
  value,
  onChange,
}: {
  value: {
    label?: string;
    street1?: string;
    street2?: string;
    city?: string;
    state?: string;
    zip?: string;
    notes?: string;
  };
  onChange: (field: string, value: string) => void;
}) {
  return (
    <>
      <Label text="Label" />
      <TextInput
        style={styles.input}
        value={value.label || ""}
        onChangeText={(text) => onChange("label", text)}
      />

      <Label text="Street 1" />
      <TextInput
        style={styles.input}
        value={value.street1 || ""}
        onChangeText={(text) => onChange("street1", text)}
      />

      <Label text="Street 2" />
      <TextInput
        style={styles.input}
        value={value.street2 || ""}
        onChangeText={(text) => onChange("street2", text)}
      />

      <Label text="City" />
      <TextInput
        style={styles.input}
        value={value.city || ""}
        onChangeText={(text) => onChange("city", text)}
      />

      <Label text="State" />
      <TextInput
        style={styles.input}
        value={value.state || ""}
        onChangeText={(text) => onChange("state", text)}
      />

      <Label text="ZIP" />
      <TextInput
        style={styles.input}
        value={value.zip || ""}
        onChangeText={(text) => onChange("zip", text)}
      />

      <Label text="Address Notes" />
      <TextInput
        style={[styles.input, styles.textArea]}
        value={value.notes || ""}
        onChangeText={(text) => onChange("notes", text)}
        multiline
      />
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F7FB" },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: "800", color: "#111827", marginBottom: 16 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  subCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: "#111827" },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: "#111827",
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: "top",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  switchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  switchLabel: {
    fontSize: 14,
    color: "#374151",
    fontWeight: "600",
  },
  infoBox: {
    backgroundColor: "#EEF2FF",
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  infoText: {
    color: "#4338CA",
    fontSize: 14,
    fontWeight: "500",
  },
  subCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  subCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    flex: 1,
  },
  subCardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  smallButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
  },
  smallButtonActive: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },
  smallButtonText: {
    color: "#111827",
    fontSize: 12,
    fontWeight: "700",
  },
  smallButtonTextActive: {
    color: "#FFFFFF",
  },
  smallActionButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#EEF2FF",
  },
  smallActionButtonText: {
    color: "#3730A3",
    fontSize: 12,
    fontWeight: "700",
  },
  deleteButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#FEE2E2",
  },
  deleteButtonText: {
    color: "#B91C1C",
    fontSize: 12,
    fontWeight: "700",
  },
  secondaryButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  secondaryButtonText: {
    color: "#111827",
    fontSize: 16,
    fontWeight: "700",
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#111827",
    fontSize: 16,
    fontWeight: "700",
  },
  primaryButton: {
    flex: 1,
    backgroundColor: "#111827",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.6,
  },
});