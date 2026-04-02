import React, { useEffect, useMemo, useState } from "react";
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
import { useLocalSearchParams, useRouter } from "expo-router";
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

function sanitizeRole(role: string | undefined): EmployeeRole {
  if (!role) return "employee";
  if (EMPLOYEE_ROLES.includes(role as EmployeeRole)) {
    return role as EmployeeRole;
  }
  return "employee";
}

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

export default function EditEmployeeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const employeeId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);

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

  const canSave = useMemo(
    () => !!employeeId && name.trim().length > 0 && !saving && !loading && !notFound,
    [employeeId, name, saving, loading, notFound]
  );

  useEffect(() => {
    let isMounted = true;

    const loadEmployee = async () => {
      if (!employeeId) {
        if (isMounted) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      try {
        setLoading(true);
        setNotFound(false);

        const employee = await employeesLib.getEmployeeById(employeeId);

        if (!isMounted) return;

        if (!employee) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        const safeRole = sanitizeRole(employee.role);

        setName(employee.name || employee.fullName || "");
        setRole(safeRole);
        setPermissions(
          employee.permissions && typeof employee.permissions === "object"
            ? { ...FALLBACK_PERMISSIONS, ...employee.permissions }
            : getRolePermissions(safeRole)
        );
        setTitle(employee.title || "");
        setPhone(employee.phone || "");
        setMobile(employee.mobile || "");
        setEmail(employee.email || "");
        setNotes(employee.notes || "");
        setIsActive(String(employee.status || "active") !== "inactive");
      } catch (error) {
        console.error("Failed to load employee:", error);
        if (isMounted) {
          Alert.alert("Error", "Could not load employee.");
          setNotFound(true);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadEmployee();

    return () => {
      isMounted = false;
    };
  }, [employeeId]);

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
    if (!employeeId) {
      Alert.alert("Missing ID", "Employee ID is missing.");
      return;
    }

    if (!name.trim()) {
      Alert.alert("Missing name", "Please enter an employee name.");
      return;
    }

    try {
      setSaving(true);

      const updated = await employeesLib.updateEmployee(employeeId, {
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

      if (!updated) {
        Alert.alert("Not found", "Employee could not be updated.");
        return;
      }

      router.replace({
        pathname: "/employees/[id]",
        params: { id: updated.id },
      });
    } catch (error) {
      console.error("Failed to update employee:", error);
      Alert.alert("Error", "Could not update employee.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!employeeId) return;

    Alert.alert("Delete Employee", "Are you sure you want to delete this employee?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const deleted = await employeesLib.deleteEmployee(employeeId);
            if (!deleted) {
              Alert.alert("Not found", "Employee could not be deleted.");
              return;
            }

            router.replace("/schedule" as any);
          } catch (error) {
            console.error("Failed to delete employee:", error);
            Alert.alert("Error", "Could not delete employee.");
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerWrap}>
          <Text style={styles.loadingText}>Loading employee...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (notFound) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Employee</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.centerWrap}>
          <Text style={styles.notFoundTitle}>Employee not found</Text>
          <Text style={styles.notFoundText}>
            This employee record could not be loaded.
          </Text>

          <TouchableOpacity
            style={styles.returnButton}
            onPress={() => router.back()}
          >
            <Text style={styles.returnButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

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
            <Text style={styles.headerTitle}>Edit Employee</Text>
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

            <Text style={styles.label}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Notes"
              style={[styles.input, styles.textArea]}
              multiline
              textAlignVertical="top"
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
              Changing role resets permissions to that role’s default set.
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

          <TouchableOpacity
            style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
            disabled={!canSave}
            onPress={handleSave}
          >
            <Text style={styles.saveButtonText}>
              {saving ? "Saving..." : "Save Changes"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
            <Text style={styles.deleteButtonText}>Delete Employee</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F5F6FA" },
  flex: { flex: 1 },
  content: { paddingBottom: 40 },
  centerWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: { fontSize: 15, color: "#6B7280" },
  notFoundTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  notFoundText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 20,
  },
  returnButton: {
    backgroundColor: "#111827",
    borderRadius: 14,
    padding: 12,
  },
  returnButtonText: { color: "#FFF", fontWeight: "700" },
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
    margin: 16,
    backgroundColor: "#111827",
    padding: 14,
    borderRadius: 10,
  },
  saveButtonDisabled: {
    backgroundColor: "#9CA3AF",
  },
  saveButtonText: {
    color: "#FFF",
    textAlign: "center",
    fontWeight: "700",
  },
  deleteButton: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    padding: 14,
    borderRadius: 10,
  },
  deleteButtonText: {
    color: "#DC2626",
    textAlign: "center",
    fontWeight: "700",
  },
});