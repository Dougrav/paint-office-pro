import React, { useMemo, useState } from "react";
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
import * as employeesLib from "@/lib/employees";
import * as permissionsLib from "@/lib/permissions";

const EMPLOYEE_ROLES = [
  "employee",
  "estimator",
  "office",
  "subcontractor",
] as const;

type EmployeeRole = (typeof EMPLOYEE_ROLES)[number];

type PermissionMap = Record<string, boolean>;

const PERMISSION_LABELS: Record<string, string> = {
  canViewCustomers: "View Customers",
  canEditCustomers: "Edit Customers",
  canCreateEstimates: "Create Estimates",
  canEditEstimates: "Edit Estimates",
  canViewSchedule: "View Schedule",
  canScheduleWorkOrders: "Schedule Work Orders",
  canAssignWorkOrders: "Assign Work Orders",
  canViewWorkOrders: "View Work Orders",
  canEditWorkOrders: "Edit Work Orders",
  canStartEndJobs: "Start / End Jobs",
  canCompleteWorkOrders: "Complete Work Orders",
  canCreateInvoices: "Create Invoices",
  canViewInvoices: "View Invoices",
  canRecordPayments: "Record Payments",
  canManageEmployees: "Manage Employees",
  canManageSubcontractors: "Manage Subcontractors",
  canManageCompanySettings: "Manage Company Settings",
};

const FALLBACK_PERMISSIONS: PermissionMap = {
  canViewCustomers: false,
  canEditCustomers: false,
  canCreateEstimates: false,
  canEditEstimates: false,
  canViewSchedule: false,
  canScheduleWorkOrders: false,
  canAssignWorkOrders: false,
  canViewWorkOrders: false,
  canEditWorkOrders: false,
  canStartEndJobs: false,
  canCompleteWorkOrders: false,
  canCreateInvoices: false,
  canViewInvoices: false,
  canRecordPayments: false,
  canManageEmployees: false,
  canManageSubcontractors: false,
  canManageCompanySettings: false,
};

function getFallbackPermissionsByRole(role: EmployeeRole): PermissionMap {
  switch (role) {
    case "office":
      return {
        ...FALLBACK_PERMISSIONS,
        canViewCustomers: true,
        canEditCustomers: true,
        canCreateEstimates: true,
        canEditEstimates: true,
        canViewSchedule: true,
        canScheduleWorkOrders: true,
        canAssignWorkOrders: true,
        canViewWorkOrders: true,
        canEditWorkOrders: true,
        canCreateInvoices: true,
        canViewInvoices: true,
        canRecordPayments: true,
      };

    case "estimator":
      return {
        ...FALLBACK_PERMISSIONS,
        canViewCustomers: true,
        canEditCustomers: true,
        canCreateEstimates: true,
        canEditEstimates: true,
        canViewSchedule: true,
        canViewWorkOrders: true,
        canViewInvoices: true,
      };

    case "subcontractor":
      return {
        ...FALLBACK_PERMISSIONS,
        canViewSchedule: true,
        canViewWorkOrders: true,
        canStartEndJobs: true,
        canCompleteWorkOrders: true,
      };

    case "employee":
    default:
      return {
        ...FALLBACK_PERMISSIONS,
        canViewSchedule: true,
        canViewWorkOrders: true,
        canStartEndJobs: true,
        canCompleteWorkOrders: true,
      };
  }
}

function getRolePermissions(role: EmployeeRole): PermissionMap {
  const fn = (permissionsLib as any).getDefaultPermissionsByRole;
  if (typeof fn === "function") {
    const result = fn(role);
    if (result && typeof result === "object") {
      return { ...FALLBACK_PERMISSIONS, ...result };
    }
  }
  return getFallbackPermissionsByRole(role);
}

function normalizePermissionMap(input: PermissionMap): PermissionMap {
  const fn = (permissionsLib as any).normalizePermissions;
  if (typeof fn === "function") {
    const result = fn(input);
    if (result && typeof result === "object") {
      return result;
    }
  }

  const normalized: PermissionMap = {};
  for (const key of Object.keys(FALLBACK_PERMISSIONS)) {
    normalized[key] = Boolean(input[key]);
  }
  return normalized;
}

export default function CreateEmployeeScreen() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [role, setRole] = useState<EmployeeRole>("employee");
  const [permissions, setPermissions] = useState<PermissionMap>(
    getRolePermissions("employee")
  );
  const [title, setTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const canSave = useMemo(() => {
    return name.trim().length > 0 && !saving;
  }, [name, saving]);

  const handleRoleChange = (nextRole: EmployeeRole) => {
    setRole(nextRole);
    setPermissions(getRolePermissions(nextRole));
  };

  const handleTogglePermission = (key: string, value: boolean) => {
    setPermissions((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Missing name", "Please enter an employee name.");
      return;
    }

    try {
      setSaving(true);

      const created = await employeesLib.createEmployee({
        name: name.trim(),
        fullName: name.trim(),
        role,
        permissions: normalizePermissionMap(permissions) as any,
        title: title.trim(),
        phone: phone.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        notes: notes.trim(),
        status: isActive ? "active" : "inactive",
      });

      router.replace({
        pathname: "/employees/[id]",
        params: { id: created.id },
      });
    } catch (error) {
      console.error("Failed to create employee:", error);
      Alert.alert("Error", "Could not create employee.");
    } finally {
      setSaving(false);
    }
  };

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
            <Text style={styles.headerTitle}>New Employee</Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Basic Info</Text>

            <Text style={styles.label}>Name *</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Employee name"
              style={styles.input}
            />

            <Text style={styles.label}>Role</Text>
            <View style={styles.roleWrap}>
              {EMPLOYEE_ROLES.map((item) => {
                const active = role === item;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[styles.roleChip, active && styles.roleChipActive]}
                    onPress={() => handleRoleChange(item)}
                  >
                    <Text
                      style={[
                        styles.roleChipText,
                        active && styles.roleChipTextActive,
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Painter, Estimator, Office Manager..."
              style={styles.input}
            />

            <View style={styles.switchRow}>
              <View style={styles.switchTextWrap}>
                <Text style={styles.labelNoMargin}>Active Status</Text>
                <Text style={styles.helpText}>
                  Turn off if this employee is inactive.
                </Text>
              </View>
              <Switch value={isActive} onValueChange={setIsActive} />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Permissions</Text>
            <Text style={styles.sectionHelp}>
              Role sets the default permissions. You can change them below.
            </Text>

            {Object.keys(permissions).map((key) => (
              <View key={key} style={styles.permissionRow}>
                <View style={styles.permissionTextWrap}>
                  <Text style={styles.permissionLabel}>
                    {PERMISSION_LABELS[key] || key}
                  </Text>
                </View>
                <Switch
                  value={Boolean(permissions[key])}
                  onValueChange={(value) => handleTogglePermission(key, value)}
                />
              </View>
            ))}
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
              {saving ? "Saving..." : "Create Employee"}
            </Text>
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
  sectionHelp: {
    marginTop: -4,
    marginBottom: 10,
    fontSize: 12,
    color: "#6B7280",
    lineHeight: 18,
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
  roleWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  roleChip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  roleChipActive: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },
  roleChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    textTransform: "capitalize",
  },
  roleChipTextActive: {
    color: "#FFFFFF",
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
  permissionRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingVertical: 8,
  },
  permissionTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  permissionLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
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
});