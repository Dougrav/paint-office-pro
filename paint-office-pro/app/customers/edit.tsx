import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";

import {
  getCustomerById,
  updateCustomer,
  type Customer,
  type CustomerAddress,
  type CustomerEmail,
  type CustomerPhone,
} from "@/lib/customers";

function uid(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function makePhone(label = "cell", number = "", isDefault = false): CustomerPhone {
  return {
    id: uid("phone"),
    label,
    number,
    isDefault,
  };
}

function makeEmail(label = "personal", email = "", isDefault = false): CustomerEmail {
  return {
    id: uid("email"),
    label,
    email,
    isDefault,
  };
}

function makeAddress(
  type: string = "service",
  label?: string,
  isDefault = false
): CustomerAddress {
  return {
    id: uid("addr"),
    label: label || (type === "billing" ? "Billing" : "Service Address"),
    street1: "",
    street2: "",
    city: "",
    state: "",
    zip: "",
    notes: "",
    isDefault,
    type,
  };
}

function clonePhone(phone: CustomerPhone): CustomerPhone {
  return {
    id: phone.id || uid("phone"),
    label: phone.label || "cell",
    number: phone.number || "",
    isDefault: !!phone.isDefault,
  };
}

function cloneEmail(email: CustomerEmail): CustomerEmail {
  return {
    id: email.id || uid("email"),
    label: email.label || "personal",
    email: email.email || "",
    isDefault: !!email.isDefault,
  };
}

function cloneAddress(address: CustomerAddress): CustomerAddress {
  return {
    id: address.id || uid("addr"),
    label: address.label || (address.type === "billing" ? "Billing" : "Service Address"),
    street1: address.street1 || "",
    street2: address.street2 || "",
    city: address.city || "",
    state: address.state || "",
    zip: address.zip || "",
    notes: address.notes || "",
    isDefault: !!address.isDefault,
    type: address.type || "service",
  };
}

function getBillingAddress(addresses: CustomerAddress[]): CustomerAddress | null {
  return addresses.find((a) => (a.type || "").toLowerCase() === "billing") || null;
}

function getServiceAddresses(addresses: CustomerAddress[]): CustomerAddress[] {
  return addresses.filter((a) => (a.type || "").toLowerCase() === "service");
}

function ensureSingleDefaultPhone(phones: CustomerPhone[]): CustomerPhone[] {
  const cleaned = phones.filter((p) => String(p.number || "").trim());
  if (cleaned.length === 0) return [];

  let foundDefault = false;
  const next = cleaned.map((p, index) => {
    let isDefault = !!p.isDefault;
    if (isDefault && !foundDefault) {
      foundDefault = true;
      return { ...p, isDefault: true };
    }
    if (isDefault && foundDefault) {
      return { ...p, isDefault: false };
    }
    if (!foundDefault && index === 0) {
      return { ...p, isDefault: true };
    }
    return { ...p, isDefault: false };
  });

  if (!next.some((p) => p.isDefault) && next[0]) {
    next[0].isDefault = true;
  }

  return next;
}

function ensureSingleDefaultEmail(emails: CustomerEmail[]): CustomerEmail[] {
  const cleaned = emails.filter((e) => String(e.email || "").trim());
  if (cleaned.length === 0) return [];

  let foundDefault = false;
  const next = cleaned.map((e, index) => {
    let isDefault = !!e.isDefault;
    if (isDefault && !foundDefault) {
      foundDefault = true;
      return { ...e, isDefault: true };
    }
    if (isDefault && foundDefault) {
      return { ...e, isDefault: false };
    }
    if (!foundDefault && index === 0) {
      return { ...e, isDefault: true };
    }
    return { ...e, isDefault: false };
  });

  if (!next.some((e) => e.isDefault) && next[0]) {
    next[0].isDefault = true;
  }

  return next;
}

export default function EditCustomerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();

  const customerId = useMemo(() => {
    const raw = params.id;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params.id]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState<Customer | null>(null);

  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");

  const [phones, setPhones] = useState<CustomerPhone[]>([]);
  const [emails, setEmails] = useState<CustomerEmail[]>([]);

  const [billingAddress, setBillingAddress] = useState<CustomerAddress>(
    makeAddress("billing", "Billing", true)
  );
  const [serviceAddresses, setServiceAddresses] = useState<CustomerAddress[]>([
    makeAddress("service", "Service Address 1", true),
  ]);
  const [useBillingAsService, setUseBillingAsService] = useState(false);

  useEffect(() => {
    let active = true;

    const loadCustomer = async () => {
      try {
        if (!customerId) {
          Alert.alert("Missing customer", "No customer ID was provided.");
          router.replace("/(tabs)/customers");
          return;
        }

        const customer = await getCustomerById(customerId);

        if (!customer) {
          Alert.alert("Customer not found", "This customer could not be found.");
          router.replace("/(tabs)/customers");
          return;
        }

        if (!active) return;

        const clonedPhones =
          Array.isArray(customer.phones) && customer.phones.length > 0
            ? customer.phones.map(clonePhone)
            : customer.phone
              ? [makePhone("cell", customer.phone, true)]
              : [makePhone("cell", "", true)];

        const clonedEmails =
          Array.isArray(customer.emails) && customer.emails.length > 0
            ? customer.emails.map(cloneEmail)
            : customer.email
              ? [makeEmail("personal", customer.email, true)]
              : [makeEmail("personal", "", true)];

        const allAddresses =
          Array.isArray(customer.addresses) && customer.addresses.length > 0
            ? customer.addresses.map(cloneAddress)
            : customer.address
              ? [
                  {
                    ...makeAddress("billing", "Billing", true),
                    street1: customer.address,
                  },
                ]
              : [makeAddress("billing", "Billing", true)];

        const billing =
          getBillingAddress(allAddresses) || makeAddress("billing", "Billing", true);

        let services = getServiceAddresses(allAddresses);

        if (services.length === 0) {
          services = [
            makeAddress("service", "Service Address 1", true),
          ];
        } else {
          services = services.map((addr, index) => ({
            ...addr,
            label: addr.label || `Service Address ${index + 1}`,
            isDefault: index === 0 ? true : !!addr.isDefault,
          }));
        }

        setRecord(customer);
        setName(customer.name || "");
        setNotes(customer.notes || "");
        setPhones(clonedPhones);
        setEmails(clonedEmails);
        setBillingAddress({
          ...billing,
          type: "billing",
          label: billing.label || "Billing",
          isDefault: true,
        });
        setServiceAddresses(services);
        setUseBillingAsService(!!customer.useBillingAsService);
      } catch (error) {
        console.error("Failed to load customer", error);
        Alert.alert("Error", "Could not load customer.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCustomer();

    return () => {
      active = false;
    };
  }, [customerId, router]);

  const updatePhoneField = (id: string, field: keyof CustomerPhone, value: string | boolean) => {
    setPhones((prev) =>
      prev.map((phone) =>
        phone.id === id ? { ...phone, [field]: value } : phone
      )
    );
  };

  const addPhone = () => {
    setPhones((prev) => [
      ...prev,
      makePhone("other", "", prev.length === 0),
    ]);
  };

  const removePhone = (id: string) => {
    setPhones((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) return [makePhone("cell", "", true)];
      if (!next.some((p) => p.isDefault)) next[0].isDefault = true;
      return [...next];
    });
  };

  const setDefaultPhone = (id: string) => {
    setPhones((prev) =>
      prev.map((phone) => ({
        ...phone,
        isDefault: phone.id === id,
      }))
    );
  };

  const updateEmailField = (id: string, field: keyof CustomerEmail, value: string | boolean) => {
    setEmails((prev) =>
      prev.map((email) =>
        email.id === id ? { ...email, [field]: value } : email
      )
    );
  };

  const addEmail = () => {
    setEmails((prev) => [
      ...prev,
      makeEmail("other", "", prev.length === 0),
    ]);
  };

  const removeEmail = (id: string) => {
    setEmails((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) return [makeEmail("personal", "", true)];
      if (!next.some((e) => e.isDefault)) next[0].isDefault = true;
      return [...next];
    });
  };

  const setDefaultEmail = (id: string) => {
    setEmails((prev) =>
      prev.map((email) => ({
        ...email,
        isDefault: email.id === id,
      }))
    );
  };

  const updateBillingField = (field: keyof CustomerAddress, value: string | boolean) => {
    setBillingAddress((prev) => ({
      ...prev,
      [field]: value,
      type: "billing",
      label: prev.label || "Billing",
      isDefault: true,
    }));
  };

  const updateServiceField = (id: string, field: keyof CustomerAddress, value: string | boolean) => {
    setServiceAddresses((prev) =>
      prev.map((addr) =>
        addr.id === id ? { ...addr, [field]: value } : addr
      )
    );
  };

  const addServiceAddress = () => {
    setServiceAddresses((prev) => [
      ...prev,
      makeAddress("service", `Service Address ${prev.length + 1}`, false),
    ]);
  };

  const removeServiceAddress = (id: string) => {
    setServiceAddresses((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) {
        return [makeAddress("service", "Service Address 1", true)];
      }
      if (!next.some((a) => a.isDefault)) next[0].isDefault = true;
      return next.map((a, index) => ({
        ...a,
        label: a.label || `Service Address ${index + 1}`,
      }));
    });
  };

  const handleSave = async () => {
    try {
      if (!record?.id) {
        Alert.alert("Error", "Customer record is missing.");
        return;
      }

      if (!name.trim()) {
        Alert.alert("Missing name", "Customer name is required.");
        return;
      }

      setSaving(true);

      const cleanedPhones = ensureSingleDefaultPhone(
        phones.map((phone) => ({
          ...phone,
          label: String(phone.label || "").trim() || "other",
          number: String(phone.number || "").trim(),
        }))
      );

      const cleanedEmails = ensureSingleDefaultEmail(
        emails.map((email) => ({
          ...email,
          label: String(email.label || "").trim() || "other",
          email: String(email.email || "").trim(),
        }))
      );

      const cleanedBillingAddress: CustomerAddress = {
        ...billingAddress,
        id: billingAddress.id || uid("addr"),
        label: String(billingAddress.label || "Billing").trim() || "Billing",
        street1: String(billingAddress.street1 || "").trim(),
        street2: String(billingAddress.street2 || "").trim(),
        city: String(billingAddress.city || "").trim(),
        state: String(billingAddress.state || "").trim(),
        zip: String(billingAddress.zip || "").trim(),
        notes: String(billingAddress.notes || "").trim(),
        type: "billing",
        isDefault: true,
      };

      let cleanedServiceAddresses: CustomerAddress[] = [];

      if (useBillingAsService) {
        cleanedServiceAddresses = [
          {
            ...cleanedBillingAddress,
            id: uid("addr"),
            label: "Service Address 1",
            type: "service",
            isDefault: true,
          },
        ];
      } else {
        cleanedServiceAddresses = serviceAddresses
          .map((addr, index) => ({
            ...addr,
            id: addr.id || uid("addr"),
            label:
              String(addr.label || `Service Address ${index + 1}`).trim() ||
              `Service Address ${index + 1}`,
            street1: String(addr.street1 || "").trim(),
            street2: String(addr.street2 || "").trim(),
            city: String(addr.city || "").trim(),
            state: String(addr.state || "").trim(),
            zip: String(addr.zip || "").trim(),
            notes: String(addr.notes || "").trim(),
            type: "service",
            isDefault: index === 0,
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

        if (cleanedServiceAddresses.length === 0) {
          cleanedServiceAddresses = [
            makeAddress("service", "Service Address 1", true),
          ];
        }
      }

      const nextAddresses = [cleanedBillingAddress, ...cleanedServiceAddresses];

      await updateCustomer(record.id, {
        name: name.trim(),
        notes: notes.trim(),
        phones: cleanedPhones,
        emails: cleanedEmails,
        addresses: nextAddresses,
        useBillingAsService,
      });

      router.replace({
        pathname: "/customers/[id]",
        params: { id: record.id },
      });
    } catch (error) {
      console.error("Failed to save customer", error);
      Alert.alert("Error", "Could not save customer changes.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.loadingText}>Loading customer...</Text>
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
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <Pressable
              style={styles.secondaryButton}
              onPress={() => {
                if (record?.id) {
                  router.replace({
                    pathname: "/customers/[id]",
                    params: { id: record.id },
                  });
                } else {
                  router.back();
                }
              }}
            >
              <Text style={styles.secondaryButtonText}>Back</Text>
            </Pressable>

            <Pressable
              style={[styles.primaryButton, saving && styles.buttonDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.primaryButtonText}>
                {saving ? "Saving..." : "Save Customer"}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.pageTitle}>Edit Customer</Text>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Basic Info</Text>

            <Text style={styles.label}>Customer Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Customer name"
              style={styles.input}
            />

            <Text style={styles.label}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Notes"
              multiline
              style={[styles.input, styles.textarea]}
            />
          </View>

          <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Phone Numbers</Text>
              <Pressable style={styles.smallButton} onPress={addPhone}>
                <Text style={styles.smallButtonText}>Add Phone</Text>
              </Pressable>
            </View>

            {phones.map((phone, index) => (
              <View key={phone.id} style={styles.subCard}>
                <Text style={styles.subCardTitle}>Phone {index + 1}</Text>

                <Text style={styles.label}>Type</Text>
                <TextInput
                  value={phone.label}
                  onChangeText={(value) => updatePhoneField(phone.id, "label", value)}
                  placeholder="cell, work, home, other"
                  style={styles.input}
                />

                <Text style={styles.label}>Number</Text>
                <TextInput
                  value={phone.number}
                  onChangeText={(value) => updatePhoneField(phone.id, "number", value)}
                  placeholder="Phone number"
                  keyboardType="phone-pad"
                  style={styles.input}
                />

                <View style={styles.inlineRow}>
                  <Text style={styles.switchLabel}>Default phone</Text>
                  <Switch
                    value={!!phone.isDefault}
                    onValueChange={() => setDefaultPhone(phone.id)}
                  />
                </View>

                <Pressable
                  style={styles.deleteButton}
                  onPress={() => removePhone(phone.id)}
                >
                  <Text style={styles.deleteButtonText}>Remove Phone</Text>
                </Pressable>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Email Addresses</Text>
              <Pressable style={styles.smallButton} onPress={addEmail}>
                <Text style={styles.smallButtonText}>Add Email</Text>
              </Pressable>
            </View>

            {emails.map((email, index) => (
              <View key={email.id} style={styles.subCard}>
                <Text style={styles.subCardTitle}>Email {index + 1}</Text>

                <Text style={styles.label}>Type</Text>
                <TextInput
                  value={email.label}
                  onChangeText={(value) => updateEmailField(email.id, "label", value)}
                  placeholder="personal, work, billing, other"
                  style={styles.input}
                />

                <Text style={styles.label}>Email</Text>
                <TextInput
                  value={email.email}
                  onChangeText={(value) => updateEmailField(email.id, "email", value)}
                  placeholder="Email address"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                />

                <View style={styles.inlineRow}>
                  <Text style={styles.switchLabel}>Default email</Text>
                  <Switch
                    value={!!email.isDefault}
                    onValueChange={() => setDefaultEmail(email.id)}
                  />
                </View>

                <Pressable
                  style={styles.deleteButton}
                  onPress={() => removeEmail(email.id)}
                >
                  <Text style={styles.deleteButtonText}>Remove Email</Text>
                </Pressable>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Billing Address</Text>

            <Text style={styles.label}>Label</Text>
            <TextInput
              value={billingAddress.label}
              onChangeText={(value) => updateBillingField("label", value)}
              placeholder="Billing"
              style={styles.input}
            />

            <Text style={styles.label}>Street 1</Text>
            <TextInput
              value={billingAddress.street1}
              onChangeText={(value) => updateBillingField("street1", value)}
              placeholder="Street address"
              style={styles.input}
            />

            <Text style={styles.label}>Street 2</Text>
            <TextInput
              value={billingAddress.street2}
              onChangeText={(value) => updateBillingField("street2", value)}
              placeholder="Apartment, suite, etc."
              style={styles.input}
            />

            <Text style={styles.label}>City</Text>
            <TextInput
              value={billingAddress.city}
              onChangeText={(value) => updateBillingField("city", value)}
              placeholder="City"
              style={styles.input}
            />

            <Text style={styles.label}>State</Text>
            <TextInput
              value={billingAddress.state}
              onChangeText={(value) => updateBillingField("state", value)}
              placeholder="State"
              style={styles.input}
            />

            <Text style={styles.label}>ZIP</Text>
            <TextInput
              value={billingAddress.zip}
              onChangeText={(value) => updateBillingField("zip", value)}
              placeholder="ZIP code"
              style={styles.input}
            />

            <Text style={styles.label}>Notes</Text>
            <TextInput
              value={billingAddress.notes || ""}
              onChangeText={(value) => updateBillingField("notes", value)}
              placeholder="Billing address notes"
              style={styles.input}
            />
          </View>

          <View style={styles.card}>
            <View style={styles.inlineRow}>
              <Text style={styles.sectionTitle}>Service Addresses</Text>
              <View style={styles.inlineRowRight}>
                <Text style={styles.switchLabel}>Use billing as service</Text>
                <Switch
                  value={useBillingAsService}
                  onValueChange={setUseBillingAsService}
                />
              </View>
            </View>

            {!useBillingAsService ? (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionSubtitle}>Service Address List</Text>
                  <Pressable style={styles.smallButton} onPress={addServiceAddress}>
                    <Text style={styles.smallButtonText}>Add Address</Text>
                  </Pressable>
                </View>

                {serviceAddresses.map((addr, index) => (
                  <View key={addr.id} style={styles.subCard}>
                    <Text style={styles.subCardTitle}>Service Address {index + 1}</Text>

                    <Text style={styles.label}>Label</Text>
                    <TextInput
                      value={addr.label}
                      onChangeText={(value) => updateServiceField(addr.id, "label", value)}
                      placeholder={`Service Address ${index + 1}`}
                      style={styles.input}
                    />

                    <Text style={styles.label}>Street 1</Text>
                    <TextInput
                      value={addr.street1}
                      onChangeText={(value) => updateServiceField(addr.id, "street1", value)}
                      placeholder="Street address"
                      style={styles.input}
                    />

                    <Text style={styles.label}>Street 2</Text>
                    <TextInput
                      value={addr.street2 || ""}
                      onChangeText={(value) => updateServiceField(addr.id, "street2", value)}
                      placeholder="Apartment, suite, etc."
                      style={styles.input}
                    />

                    <Text style={styles.label}>City</Text>
                    <TextInput
                      value={addr.city || ""}
                      onChangeText={(value) => updateServiceField(addr.id, "city", value)}
                      placeholder="City"
                      style={styles.input}
                    />

                    <Text style={styles.label}>State</Text>
                    <TextInput
                      value={addr.state || ""}
                      onChangeText={(value) => updateServiceField(addr.id, "state", value)}
                      placeholder="State"
                      style={styles.input}
                    />

                    <Text style={styles.label}>ZIP</Text>
                    <TextInput
                      value={addr.zip || ""}
                      onChangeText={(value) => updateServiceField(addr.id, "zip", value)}
                      placeholder="ZIP code"
                      style={styles.input}
                    />

                    <Text style={styles.label}>Notes</Text>
                    <TextInput
                      value={addr.notes || ""}
                      onChangeText={(value) => updateServiceField(addr.id, "notes", value)}
                      placeholder="Service address notes"
                      style={styles.input}
                    />

                    <Pressable
                      style={styles.deleteButton}
                      onPress={() => removeServiceAddress(addr.id)}
                    >
                      <Text style={styles.deleteButtonText}>Remove Address</Text>
                    </Pressable>
                  </View>
                ))}
              </>
            ) : (
              <Text style={styles.helperText}>
                Service address will be saved from the billing address.
              </Text>
            )}
          </View>

          <View style={styles.footerSpace} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F7F8FA",
  },
  flex: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    fontSize: 16,
    color: "#374151",
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 16,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  subCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  subCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 10,
  },
  sectionSubtitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
  },
  textarea: {
    minHeight: 110,
    textAlignVertical: "top",
  },
  primaryButton: {
    backgroundColor: "#111827",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 130,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 100,
  },
  secondaryButtonText: {
    color: "#111827",
    fontWeight: "700",
    fontSize: 15,
  },
  smallButton: {
    backgroundColor: "#EEF2FF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  smallButtonText: {
    color: "#3730A3",
    fontWeight: "700",
    fontSize: 13,
  },
  deleteButton: {
    marginTop: 12,
    alignSelf: "flex-start",
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  deleteButtonText: {
    color: "#B91C1C",
    fontWeight: "700",
    fontSize: 13,
  },
  inlineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 12,
  },
  inlineRowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  switchLabel: {
    flex: 1,
    fontSize: 14,
    color: "#374151",
    fontWeight: "500",
  },
  helperText: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  footerSpace: {
    height: 24,
  },
});