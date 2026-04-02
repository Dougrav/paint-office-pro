import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as employeesLib from "@/lib/employees";
import * as workOrdersLib from "@/lib/workOrders";

type Employee = {
  id?: string;
  name?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  title?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  status?: string;
  notes?: string;
};

type WorkOrder = {
  id?: string;
  customerName?: string;
  title?: string;
  description?: string;
  scheduledDate?: string;
  scheduledDateISO?: string;
  scheduledTime?: string;
  status?: string;
  location?: string;
  assignedEmployeeId?: string;
  employeeId?: string;
  assignedEmployeeName?: string;
  employeeName?: string;
};

const VALID_EMPLOYEE_ROLES = [
  "employee",
  "estimator",
  "office",
  "subcontractor",
] as const;

type ValidEmployeeRole = (typeof VALID_EMPLOYEE_ROLES)[number];

function normalizeText(value: unknown) {
  return String(value || "").trim();
}

function normalizeLower(value: unknown) {
  return normalizeText(value).toLowerCase();
}

function isOwnerRole(role?: string | null) {
  return normalizeLower(role) === "owner";
}

function sanitizeEmployeeRole(role?: string | null): ValidEmployeeRole {
  const normalized = normalizeLower(role);
  if (
    VALID_EMPLOYEE_ROLES.includes(normalized as ValidEmployeeRole)
  ) {
    return normalized as ValidEmployeeRole;
  }
  return "employee";
}

function getEmployeeDisplayName(employee?: Employee | null) {
  if (!employee) return "Unknown Employee";

  const fullName = normalizeText(employee.fullName);
  if (fullName) return fullName;

  const name = normalizeText(employee.name);
  if (name) return name;

  const firstName = normalizeText(employee.firstName);
  const lastName = normalizeText(employee.lastName);
  const combined = `${firstName} ${lastName}`.trim();
  if (combined) return combined;

  return "Unknown Employee";
}

function getEmployeeRole(employee?: Employee | null) {
  const safeRole = sanitizeEmployeeRole(employee?.role);
  return (
    safeRole ||
    normalizeText(employee?.title) ||
    "Team Member"
  );
}

function getWorkOrderTitle(workOrder?: WorkOrder | null) {
  return (
    normalizeText(workOrder?.customerName) ||
    normalizeText(workOrder?.title) ||
    normalizeText(workOrder?.description) ||
    "Work Order"
  );
}

function getWorkOrderStatus(workOrder?: WorkOrder | null) {
  return normalizeText(workOrder?.status) || "pending";
}

function isCompletedStatus(status?: string) {
  const value = normalizeLower(status);
  return value === "completed" || value === "complete";
}

function formatDateLabel(workOrder?: WorkOrder | null) {
  const iso = normalizeText(workOrder?.scheduledDateISO);
  const fallback = normalizeText(workOrder?.scheduledDate);

  const raw = iso || fallback;
  if (!raw) return "Unscheduled";

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const date = new Date(`${raw}T12:00:00`);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  }

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  return raw;
}

function formatTimeLabel(time24?: string) {
  const text = normalizeText(time24);
  if (!text || !/^\d{2}:\d{2}$/.test(text)) return "";

  const [hourText, minuteText] = text.split(":");
  let hour = Number(hourText);
  const minute = Number(minuteText);
  const meridiem = hour >= 12 ? "PM" : "AM";

  hour = hour % 12;
  if (hour === 0) hour = 12;

  return `${hour}:${String(minute).padStart(2, "0")} ${meridiem}`;
}

function compareWorkOrders(a: WorkOrder, b: WorkOrder) {
  const aDate = normalizeText(a?.scheduledDateISO) || "9999-99-99";
  const bDate = normalizeText(b?.scheduledDateISO) || "9999-99-99";

  if (aDate !== bDate) return aDate.localeCompare(bDate);

  const aTime = normalizeText(a?.scheduledTime);
  const bTime = normalizeText(b?.scheduledTime);

  if (aTime !== bTime) return aTime.localeCompare(bTime);

  return getWorkOrderTitle(a).localeCompare(getWorkOrderTitle(b));
}

export default function EmployeeDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const employeeId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    if (!employeeId) {
      setEmployee(null);
      setWorkOrders([]);
      setError("Missing employee ID.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      let foundEmployee: Employee | null = null;

      try {
        if (typeof (employeesLib as any).getEmployeeById === "function") {
          foundEmployee = await (employeesLib as any).getEmployeeById(employeeId);
        }
      } catch (err) {
        console.warn("getEmployeeById failed:", err);
      }

      if (!foundEmployee) {
        try {
          if (typeof (employeesLib as any).loadEmployees === "function") {
            const allEmployees = await (employeesLib as any).loadEmployees();
            if (Array.isArray(allEmployees)) {
              foundEmployee =
                allEmployees.find(
                  (item: Employee) => normalizeText(item?.id) === normalizeText(employeeId)
                ) || null;
            }
          }
        } catch (err) {
          console.warn("loadEmployees failed:", err);
        }
      }

      if (!foundEmployee) {
        setEmployee(null);
        setWorkOrders([]);
        setError("Employee not found.");
        return;
      }

      if (isOwnerRole(foundEmployee.role)) {
        setEmployee(null);
        setWorkOrders([]);
        setError("Owner accounts are company accounts and are not managed as employees.");
        return;
      }

      const safeEmployee: Employee = {
        ...foundEmployee,
        role: sanitizeEmployeeRole(foundEmployee.role),
      };

      setEmployee(safeEmployee);

      let allWorkOrders: WorkOrder[] = [];

      try {
        if (typeof (workOrdersLib as any).loadWorkOrders === "function") {
          const raw = await (workOrdersLib as any).loadWorkOrders();
          if (Array.isArray(raw)) {
            allWorkOrders = raw;
          }
        }
      } catch (err) {
        console.warn("loadWorkOrders failed:", err);
      }

      const employeeName = getEmployeeDisplayName(safeEmployee);
      const employeeNameLower = normalizeLower(employeeName);

      const filtered = allWorkOrders.filter((workOrder) => {
        const idMatch =
          normalizeText(workOrder?.assignedEmployeeId) === normalizeText(employeeId) ||
          normalizeText(workOrder?.employeeId) === normalizeText(employeeId);

        const nameMatch =
          normalizeLower(workOrder?.assignedEmployeeName) === employeeNameLower ||
          normalizeLower(workOrder?.employeeName) === employeeNameLower;

        return idMatch || nameMatch;
      });

      filtered.sort(compareWorkOrders);
      setWorkOrders(filtered);
    } catch (err) {
      console.error("Failed to load employee detail:", err);
      setEmployee(null);
      setWorkOrders([]);
      setError("Failed to load employee details.");
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = workOrders.length;
    const scheduled = workOrders.filter(
      (item) =>
        normalizeText(item?.scheduledDateISO) || normalizeText(item?.scheduledDate)
    ).length;
    const unscheduled = total - scheduled;
    const completed = workOrders.filter((item) =>
      isCompletedStatus(item?.status)
    ).length;

    return { total, scheduled, unscheduled, completed };
  }, [workOrders]);

  const handleCall = useCallback(async () => {
    const phone = normalizeText(employee?.phone) || normalizeText(employee?.mobile);
    if (!phone) return;

    const url = `tel:${phone}`;
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Unable to call", "This device cannot place phone calls.");
      return;
    }

    Linking.openURL(url);
  }, [employee]);

  const handleEmail = useCallback(async () => {
    const email = normalizeText(employee?.email);
    if (!email) return;

    const url = `mailto:${email}`;
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Unable to email", "This device cannot open email links.");
      return;
    }

    Linking.openURL(url);
  }, [employee]);

  const openWorkOrder = useCallback(
    (workOrder: WorkOrder) => {
      const id = normalizeText(workOrder?.id);
      if (!id) {
        Alert.alert("Missing ID", "This work order has no ID.");
        return;
      }

      router.push({
        pathname: "/work-order/[id]",
        params: { id },
      });
    },
    [router]
  );

  const openEdit = useCallback(() => {
    if (!employeeId) {
      Alert.alert("Missing ID", "Employee ID is missing.");
      return;
    }

    router.push({
      pathname: "/employees/edit",
      params: { id: employeeId },
    });
  }, [employeeId, router]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Loading employee details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!employee) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Employee</Text>
          <View style={styles.headerActionSpacer} />
        </View>

        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>Employee not found</Text>
          <Text style={styles.emptyText}>
            {error || "The requested employee could not be found."}
          </Text>

          <TouchableOpacity style={styles.primaryButton} onPress={() => router.back()}>
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const employeeName = getEmployeeDisplayName(employee);
  const employeeRole = getEmployeeRole(employee);
  const employeePhone = normalizeText(employee.phone) || normalizeText(employee.mobile);
  const employeeEmail = normalizeText(employee.email);
  const employeeStatus = normalizeText(employee.status) || "Active";
  const employeeNotes = normalizeText(employee.notes);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Employee Details</Text>

          <TouchableOpacity style={styles.editButton} onPress={openEdit}>
            <Text style={styles.editButtonText}>Edit</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {employeeName.slice(0, 1).toUpperCase() || "E"}
            </Text>
          </View>

          <Text style={styles.nameText}>{employeeName}</Text>
          <Text style={styles.roleText}>{employeeRole}</Text>

          <View
            style={[
              styles.statusPill,
              normalizeLower(employeeStatus) === "inactive" && styles.statusPillInactive,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                normalizeLower(employeeStatus) === "inactive" &&
                  styles.statusPillTextInactive,
              ]}
            >
              {employeeStatus}
            </Text>
          </View>

          <View style={styles.infoGroup}>
            <Text style={styles.infoLabel}>Phone</Text>
            <Text style={styles.infoValue}>{employeePhone || "Not provided"}</Text>
          </View>

          <View style={styles.infoGroup}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{employeeEmail || "Not provided"}</Text>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[
                styles.secondaryButton,
                !employeePhone && styles.buttonDisabled,
              ]}
              disabled={!employeePhone}
              onPress={handleCall}
            >
              <Text
                style={[
                  styles.secondaryButtonText,
                  !employeePhone && styles.buttonDisabledText,
                ]}
              >
                Call
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.secondaryButton,
                !employeeEmail && styles.buttonDisabled,
              ]}
              disabled={!employeeEmail}
              onPress={handleEmail}
            >
              <Text
                style={[
                  styles.secondaryButtonText,
                  !employeeEmail && styles.buttonDisabledText,
                ]}
              >
                Email
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.editWideButton} onPress={openEdit}>
            <Text style={styles.editWideButtonText}>Edit Employee</Text>
          </TouchableOpacity>

          <View style={styles.notesBox}>
            <Text style={styles.infoLabel}>Notes</Text>
            <Text style={styles.notesText}>
              {employeeNotes || "No notes for this employee yet."}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Schedule Summary</Text>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.total}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.scheduled}</Text>
              <Text style={styles.statLabel}>Scheduled</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.unscheduled}</Text>
              <Text style={styles.statLabel}>Unscheduled</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{stats.completed}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Assigned Work Orders ({workOrders.length})
          </Text>

          {workOrders.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No work orders are assigned to this employee yet.
              </Text>
            </View>
          ) : (
            workOrders.map((workOrder) => {
              const title = getWorkOrderTitle(workOrder);
              const dateLabel = formatDateLabel(workOrder);
              const timeLabel = formatTimeLabel(workOrder?.scheduledTime);
              const status = getWorkOrderStatus(workOrder);
              const location = normalizeText(workOrder?.location);

              return (
                <TouchableOpacity
                  key={normalizeText(workOrder?.id) || `${title}-${dateLabel}`}
                  style={styles.workOrderCard}
                  onPress={() => openWorkOrder(workOrder)}
                >
                  <View style={styles.workOrderTopRow}>
                    <Text style={styles.workOrderTitle}>{title}</Text>
                    <View style={styles.workOrderStatusPill}>
                      <Text style={styles.workOrderStatusText}>{status}</Text>
                    </View>
                  </View>

                  <Text style={styles.workOrderMeta}>
                    Date: {dateLabel}
                    {timeLabel ? ` • ${timeLabel}` : ""}
                  </Text>

                  {!!location && (
                    <Text style={styles.workOrderMeta}>Location: {location}</Text>
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  scrollContent: {
    paddingBottom: 40,
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
  },
  loadingText: {
    fontSize: 15,
    color: "#6B7280",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 4,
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
  headerActionSpacer: {
    minWidth: 60,
  },
  editButton: {
    minWidth: 60,
    alignItems: "flex-end",
  },
  editButtonText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#2563EB",
  },
  profileCard: {
    backgroundColor: "#FFFFFF",
    margin: 16,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DBEAFE",
    alignSelf: "center",
  },
  avatarText: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  nameText: {
    marginTop: 14,
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },
  roleText: {
    marginTop: 4,
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    textTransform: "capitalize",
  },
  statusPill: {
    alignSelf: "center",
    marginTop: 12,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusPillInactive: {
    backgroundColor: "#F3F4F6",
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#166534",
  },
  statusPillTextInactive: {
    color: "#6B7280",
  },
  infoGroup: {
    marginTop: 16,
    gap: 4,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6B7280",
    textTransform: "uppercase",
  },
  infoValue: {
    fontSize: 15,
    color: "#111827",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  secondaryButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  buttonDisabled: {
    backgroundColor: "#F9FAFB",
    borderColor: "#E5E7EB",
  },
  buttonDisabledText: {
    color: "#9CA3AF",
  },
  editWideButton: {
    marginTop: 12,
    backgroundColor: "#111827",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  editWideButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  notesBox: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  notesText: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: "#374151",
  },
  section: {
    paddingHorizontal: 16,
    marginTop: 8,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    width: "47%",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
  },
  statLabel: {
    marginTop: 4,
    fontSize: 13,
    color: "#6B7280",
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#111827",
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    color: "#6B7280",
    textAlign: "center",
  },
  primaryButton: {
    marginTop: 8,
    backgroundColor: "#111827",
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  workOrderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  workOrderTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  workOrderTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  workOrderStatusPill: {
    backgroundColor: "#EEF2FF",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  workOrderStatusText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#3730A3",
    textTransform: "capitalize",
  },
  workOrderMeta: {
    marginTop: 8,
    fontSize: 14,
    color: "#374151",
  },
});