import React, { useCallback, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Modal,
} from "react-native";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  getVisibleWorkOrderByIdForCurrentUser,
  updateWorkOrder,
} from "@/lib/workOrders";
import {
  loadActiveTeamMembers,
  seedDemoTeamMembersIfNeeded,
  type TeamMember,
} from "@/lib/teamMembers";
import {
  getApprovedChangeOrderTotal,
  getChangeOrdersByWorkOrder,
  type ChangeOrder,
} from "@/lib/changeOrders";
import { createInvoiceFromWorkOrder } from "@/lib/invoices";
import { useAuth } from "@/hooks/useAuth";

const STATUS_OPTIONS = [
  { label: "Pending", value: "pending" },
  { label: "Scheduled", value: "scheduled" },
  { label: "In Progress", value: "in-progress" },
  { label: "Completed", value: "completed" },
  { label: "Declined", value: "declined" },
];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MINUTE_OPTIONS = [
  "00",
  "05",
  "10",
  "15",
  "20",
  "25",
  "30",
  "35",
  "40",
  "45",
  "50",
  "55",
];

const AM_PM_OPTIONS = ["AM", "PM"];

type PickerType =
  | "startMonth"
  | "startDay"
  | "startYear"
  | "startHour"
  | "startMinute"
  | "startAmPm"
  | "endMonth"
  | "endDay"
  | "endYear"
  | "endHour"
  | "endMinute"
  | "endAmPm"
  | null;

type DateParts = {
  month: string;
  day: string;
  year: string;
  hour: string;
  minute: string;
  amPm: string;
};

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function roundMinutesToFive(minutes: number) {
  const rounded = Math.round(minutes / 5) * 5;
  return rounded === 60 ? 55 : rounded;
}

function to12HourParts(date: Date): DateParts {
  let hours = date.getHours();
  const amPm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;

  return {
    month: MONTHS[date.getMonth()],
    day: String(date.getDate()),
    year: String(date.getFullYear()),
    hour: String(hours),
    minute: pad2(roundMinutesToFive(date.getMinutes())),
    amPm,
  };
}

function getDaysInMonth(monthName: string, year: string) {
  const monthIndex = Math.max(0, MONTHS.indexOf(monthName));
  const yearNum = Number(year) || new Date().getFullYear();
  return new Date(yearNum, monthIndex + 1, 0).getDate();
}

function partsToDate(parts: DateParts): Date {
  const monthIndex = Math.max(0, MONTHS.indexOf(parts.month));
  const day = Math.max(1, Number(parts.day) || 1);
  const year = Number(parts.year) || new Date().getFullYear();
  let hour = Number(parts.hour) || 12;
  const minute = Number(parts.minute) || 0;

  if (parts.amPm === "AM") {
    if (hour === 12) hour = 0;
  } else {
    if (hour !== 12) hour += 12;
  }

  return new Date(year, monthIndex, day, hour, minute, 0, 0);
}

function formatDateTimeParts(parts: DateParts) {
  return `${parts.month} ${parts.day}, ${parts.year}, ${parts.hour}:${parts.minute} ${parts.amPm}`;
}

function normalizeDay(parts: DateParts): DateParts {
  const maxDay = getDaysInMonth(parts.month, parts.year);
  const currentDay = Number(parts.day) || 1;
  return {
    ...parts,
    day: String(Math.min(currentDay, maxDay)),
  };
}

function formatTimestamp(date: Date) {
  const month = date.toLocaleString("en-US", { month: "short" });
  const day = date.getDate();
  const year = date.getFullYear();

  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const amPm = hours >= 12 ? "PM" : "AM";

  hours = hours % 12;
  if (hours === 0) hours = 12;

  return `${month} ${day}, ${year}, ${hours}:${minutes} ${amPm}`;
}

function appendNote(existing: string, line: string) {
  const trimmed = (existing || "").trim();
  if (!trimmed) return line;
  return `${trimmed}\n${line}`;
}

function safeMoneyNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.-]/g, "");
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function formatMoney(value: unknown): string {
  return `$${safeMoneyNumber(value).toFixed(2)}`;
}

function formatDateShort(value?: string | null): string {
  if (!value) return "N/A";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "N/A";
  return parsed.toLocaleString();
}

function getChangeOrderStatusColors(status?: string) {
  switch (status) {
    case "approved":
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

function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").trim());
}

function isTime24(value: string): boolean {
  return /^\d{2}:\d{2}$/.test(String(value || "").trim());
}

function formatDisplayDateFromISO(isoDate: string): string {
  if (!isoDate || !isISODate(isoDate)) return "";
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;

  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatDisplayTimeFrom24(time24: string): string {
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
  scheduledDateISO?: string,
  scheduledTime?: string
): string {
  const dateText = formatDisplayDateFromISO(String(scheduledDateISO || "").trim());
  const timeText = formatDisplayTimeFrom24(String(scheduledTime || "").trim());

  if (!dateText) return "Not scheduled";
  if (!timeText) return dateText;

  return `${dateText}, ${timeText}`;
}

function datePartsToISO(parts: DateParts): string {
  const monthIndex = Math.max(0, MONTHS.indexOf(parts.month)) + 1;
  const day = Math.max(1, Number(parts.day) || 1);
  const year = Number(parts.year) || new Date().getFullYear();

  return `${year}-${pad2(monthIndex)}-${pad2(day)}`;
}

function datePartsTo24HourTime(parts: DateParts): string {
  let hour = Number(parts.hour) || 12;
  const minute = Number(parts.minute) || 0;

  if (parts.amPm === "AM") {
    if (hour === 12) hour = 0;
  } else {
    if (hour !== 12) hour += 12;
  }

  return `${pad2(hour)}:${pad2(minute)}`;
}

function parseStoredSchedule(workOrder?: any): { start: DateParts; end: DateParts } | null {
  const isoDate = String(workOrder?.scheduledDateISO || "").trim();
  const time24 = String(workOrder?.scheduledTime || "").trim();

  if (isoDate && isISODate(isoDate)) {
    const startDate = new Date(
      `${isoDate}T${isTime24(time24) ? time24 : "09:00"}:00`
    );
    const endDate = new Date(startDate);
    endDate.setHours(endDate.getHours() + 1);

    return {
      start: to12HourParts(startDate),
      end: to12HourParts(endDate),
    };
  }

  const legacyValue = String(workOrder?.scheduledDate || "").trim();
  if (!legacyValue || legacyValue === "Not scheduled") return null;

  const regex =
    /^([A-Za-z]{3}) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}) (AM|PM)\s-\s([A-Za-z]{3}) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}) (AM|PM)$/;
  const match = legacyValue.match(regex);

  if (match) {
    return {
      start: {
        month: match[1],
        day: match[2],
        year: match[3],
        hour: match[4],
        minute: match[5],
        amPm: match[6],
      },
      end: {
        month: match[7],
        day: match[8],
        year: match[9],
        hour: match[10],
        minute: match[11],
        amPm: match[12],
      },
    };
  }

  const parsedLegacyDate = new Date(legacyValue);
  if (!Number.isNaN(parsedLegacyDate.getTime())) {
    const start = to12HourParts(parsedLegacyDate);
    const endDate = new Date(parsedLegacyDate);
    endDate.setHours(endDate.getHours() + 1);
    const end = to12HourParts(endDate);

    return { start, end };
  }

  return null;
}

function buildDefaultSchedule() {
  const now = new Date();
  const start = new Date(now);
  start.setMinutes(Math.ceil(start.getMinutes() / 5) * 5, 0, 0);

  const end = new Date(start);
  end.setHours(end.getHours() + 1);

  return {
    start: to12HourParts(start),
    end: to12HourParts(end),
  };
}

function SelectorBox({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <View style={{ flex: 1, minWidth: "30%", marginBottom: 10 }}>
      <Text
        style={{
          fontSize: 13,
          fontWeight: "600",
          color: "#475569",
          marginBottom: 6,
        }}
      >
        {label}
      </Text>
      <TouchableOpacity
        onPress={onPress}
        style={{
          borderWidth: 1,
          borderColor: "#cbd5e1",
          backgroundColor: "#ffffff",
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 12,
        }}
      >
        <Text style={{ color: "#0f172a", fontSize: 16 }}>{value}</Text>
      </TouchableOpacity>
    </View>
  );
}

function SectionCard({
  title,
  children,
  onLayout,
  rightAction,
}: {
  title: string;
  children: React.ReactNode;
  onLayout?: (event: any) => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <View
      onLayout={onLayout}
      style={{
        backgroundColor: "#ffffff",
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "#e2e8f0",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <Text
          style={{
            fontWeight: "700",
            fontSize: 18,
            color: "#0f172a",
            flex: 1,
            marginRight: rightAction ? 10 : 0,
          }}
        >
          {title}
        </Text>
        {rightAction}
      </View>
      {children}
    </View>
  );
}

export default function WorkOrderDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const router = useRouter();
  const { isReady, user, role, permissions, sessionVersion } = useAuth();

  const canEditWorkOrder = Boolean(permissions?.canEditWorkOrders);
  const canCompleteWorkOrder = Boolean(permissions?.canCompleteWorkOrders);
  const canStartEndJob = Boolean(permissions?.canStartEndJobs);
  const canAssignWorkOrders = Boolean(permissions?.canAssignWorkOrders);
  const canScheduleWorkOrders = Boolean(permissions?.canScheduleWorkOrders);
  const canConvertInvoice = role === "owner" || role === "office";

  const scrollRef = useRef<ScrollView | null>(null);

  const [schedulingSectionY, setSchedulingSectionY] = useState(0);
  const [workOrder, setWorkOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [scheduleError, setScheduleError] = useState("");
  const [status, setStatus] = useState("pending");
  const [notes, setNotes] = useState("");

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [assigneeModalVisible, setAssigneeModalVisible] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState<TeamMember | null>(
    null
  );

  const [changeOrders, setChangeOrders] = useState<ChangeOrder[]>([]);
  const [approvedChangeOrderTotal, setApprovedChangeOrderTotal] = useState(0);

  const initialSchedule = buildDefaultSchedule();
  const [startParts, setStartParts] = useState<DateParts>(initialSchedule.start);
  const [endParts, setEndParts] = useState<DateParts>(initialSchedule.end);
  const [pickerType, setPickerType] = useState<PickerType>(null);

  const loadScreenData = useCallback(async () => {
    if (!isReady || !id) return;

    try {
      setLoading(true);
      setSaveMessage("");
      setScheduleError("");

      await seedDemoTeamMembersIfNeeded();
      const loadedTeamMembers = await loadActiveTeamMembers();

      const found = await getVisibleWorkOrderByIdForCurrentUser(String(id), {
        user: user || undefined,
        role: role || undefined,
      });

      setTeamMembers(Array.isArray(loadedTeamMembers) ? loadedTeamMembers : []);

      if (!found) {
        setWorkOrder(null);
        setChangeOrders([]);
        setApprovedChangeOrderTotal(0);
        return;
      }

      setWorkOrder(found);
      setStatus(found.status || "pending");
      setNotes(found.notes || "");

      const matchedAssignee =
        loadedTeamMembers.find((member) => member.id === found.assignedToId) ||
        null;
      setSelectedAssignee(matchedAssignee);

      const parsed = parseStoredSchedule(found);
      if (parsed) {
        setStartParts(normalizeDay(parsed.start));
        setEndParts(normalizeDay(parsed.end));
      } else {
        const fallback = buildDefaultSchedule();
        setStartParts(fallback.start);
        setEndParts(fallback.end);
      }

      const relatedChangeOrders = await getChangeOrdersByWorkOrder(found.id);
      const approvedTotal = await getApprovedChangeOrderTotal(found.id);

      setChangeOrders(relatedChangeOrders);
      setApprovedChangeOrderTotal(approvedTotal);
    } catch (error) {
      console.error("Error loading work order:", error);
      setWorkOrder(null);
      setChangeOrders([]);
      setApprovedChangeOrderTotal(0);
    } finally {
      setLoading(false);
    }
  }, [id, isReady, role, user]);

  useFocusEffect(
    useCallback(() => {
      loadScreenData();
    }, [loadScreenData, sessionVersion])
  );

  const startSummary = formatDateTimeParts(startParts);
  const endSummary = formatDateTimeParts(endParts);

  const pickerTitleMap: Record<Exclude<PickerType, null>, string> = {
    startMonth: "Select Start Month",
    startDay: "Select Start Day",
    startYear: "Select Start Year",
    startHour: "Select Start Hour",
    startMinute: "Select Start Minute",
    startAmPm: "Select Start AM/PM",
    endMonth: "Select End Month",
    endDay: "Select End Day",
    endYear: "Select End Year",
    endHour: "Select End Hour",
    endMinute: "Select End Minute",
    endAmPm: "Select End AM/PM",
  };

  const getPickerOptions = (): string[] => {
    if (!pickerType) return [];

    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 8 }, (_, i) =>
      String(currentYear - 1 + i)
    );
    const hours = Array.from({ length: 12 }, (_, i) => String(i + 1));

    switch (pickerType) {
      case "startMonth":
      case "endMonth":
        return MONTHS;
      case "startDay":
        return Array.from(
          { length: getDaysInMonth(startParts.month, startParts.year) },
          (_, i) => String(i + 1)
        );
      case "endDay":
        return Array.from(
          { length: getDaysInMonth(endParts.month, endParts.year) },
          (_, i) => String(i + 1)
        );
      case "startYear":
      case "endYear":
        return years;
      case "startHour":
      case "endHour":
        return hours;
      case "startMinute":
      case "endMinute":
        return MINUTE_OPTIONS;
      case "startAmPm":
      case "endAmPm":
        return AM_PM_OPTIONS;
      default:
        return [];
    }
  };

  const applyPickerValue = (value: string) => {
    if (!pickerType || !canScheduleWorkOrders) return;

    if (pickerType.startsWith("start")) {
      let next = { ...startParts };
      if (pickerType === "startMonth") next.month = value;
      if (pickerType === "startDay") next.day = value;
      if (pickerType === "startYear") next.year = value;
      if (pickerType === "startHour") next.hour = value;
      if (pickerType === "startMinute") next.minute = value;
      if (pickerType === "startAmPm") next.amPm = value;
      setStartParts(normalizeDay(next));
    } else {
      let next = { ...endParts };
      if (pickerType === "endMonth") next.month = value;
      if (pickerType === "endDay") next.day = value;
      if (pickerType === "endYear") next.year = value;
      if (pickerType === "endHour") next.hour = value;
      if (pickerType === "endMinute") next.minute = value;
      if (pickerType === "endAmPm") next.amPm = value;
      setEndParts(normalizeDay(next));
    }

    setPickerType(null);

    if (status === "pending") {
      setStatus("scheduled");
    }
  };

  const handleQuickSchedule = () => {
    if (!canScheduleWorkOrders) return;

    setScheduleError("");
    setSaveMessage("");

    if (status === "pending") {
      setStatus("scheduled");
    }

    const targetY = Math.max(schedulingSectionY - 12, 0);
    scrollRef.current?.scrollTo({ y: targetY, animated: true });
  };

  const handleResetSchedule = () => {
    if (!canScheduleWorkOrders) return;

    const fallback = buildDefaultSchedule();
    setStartParts(fallback.start);
    setEndParts(fallback.end);
    setScheduleError("");
  };

  const handleQuickStartJob = () => {
    if (!canStartEndJob) return;

    const now = new Date();
    const startLine = `[Started: ${formatTimestamp(now)}]`;

    setStatus("in-progress");
    setNotes((prev) => appendNote(prev, startLine));
    setSaveMessage("Start time added. Tap Save Work Order to save.");
  };

  const handleQuickEndJob = () => {
    if (!canStartEndJob) return;

    const now = new Date();
    const endLine = `[Job Ended: ${formatTimestamp(
      now
    )} — Awaiting completion approval]`;

    setStatus("in-progress");
    setNotes((prev) => appendNote(prev, endLine));
    setSaveMessage("End time added. Job is awaiting completion approval.");
  };

  const handleQuickCompleteJob = () => {
    if (!canCompleteWorkOrder) return;

    setStatus("completed");
    setScheduleError("");
    setSaveMessage("Marked complete. Tap Save Work Order to save.");
  };

  const handleOpenNewChangeOrder = () => {
    if (!workOrder?.id) return;

    router.push({
      pathname: "/change-orders/create",
      params: {
        work_order_id: workOrder.id,
        customer_id: workOrder.customer_id || "",
      },
    });
  };

  const handleOpenChangeOrder = (changeOrderId: string) => {
    router.push(`/change-orders/${changeOrderId}`);
  };

  const handleConvertToInvoice = async () => {
    if (!workOrder?.id || creatingInvoice) return;

    try {
      setCreatingInvoice(true);
      setSaveMessage("");

      const invoice = await createInvoiceFromWorkOrder({
        id: workOrder.id,
        company_id: workOrder.company_id,
        customer_id: workOrder.customer_id,
        customerName: workOrder.customerName,
        notes: notes.trim(),
      });

      if (!invoice) {
        setSaveMessage("Could not create invoice.");
        return;
      }

      setSaveMessage(`Invoice ${invoice.invoice_number} created successfully.`);
    } catch (error) {
      console.error("Error creating invoice:", error);
      setSaveMessage("Something went wrong while creating the invoice.");
    } finally {
      setCreatingInvoice(false);
    }
  };

  const handleSave = async () => {
    if (!workOrder?.id || saving) return;

    try {
      setSaving(true);
      setSaveMessage("");
      setScheduleError("");

      let legacyScheduledDate = workOrder?.scheduledDate || "Not scheduled";
      let scheduledDateISO = workOrder?.scheduledDateISO || "";
      let scheduledTime = workOrder?.scheduledTime || "";

      if (canScheduleWorkOrders) {
        const startDate = partsToDate(startParts);
        const endDate = partsToDate(endParts);

        if (endDate.getTime() <= startDate.getTime()) {
          setScheduleError("End date and time must be after start date and time.");
          return;
        }

        scheduledDateISO = datePartsToISO(startParts);
        scheduledTime = datePartsTo24HourTime(startParts);
        legacyScheduledDate = `${formatDateTimeParts(
          startParts
        )} - ${formatDateTimeParts(endParts)}`;
      }

      const nextStatus =
        status === "pending" && canScheduleWorkOrders ? "scheduled" : status;

      const previousStatus = workOrder.status || "pending";

      const updated = await updateWorkOrder(workOrder.id, {
        status: nextStatus as any,
        scheduledDate: legacyScheduledDate,
        scheduledDateISO,
        scheduledTime,
        assignedTo: selectedAssignee?.name || "Unassigned",
        assignedToId: selectedAssignee?.id || "",
        assignedToName: selectedAssignee?.name || "Unassigned",
        assignedToRole: selectedAssignee?.role,
        notes: notes.trim(),
      } as any);

      if (!updated) {
        setSaveMessage("Could not save work order.");
        return;
      }

      const relatedChangeOrders = await getChangeOrdersByWorkOrder(updated.id);
      const approvedTotal = await getApprovedChangeOrderTotal(updated.id);

      setWorkOrder(updated);
      setStatus(updated.status || "pending");
      setNotes(updated.notes || "");
      setChangeOrders(relatedChangeOrders);
      setApprovedChangeOrderTotal(approvedTotal);

      const matchedAssignee =
        teamMembers.find((member) => member.id === updated.assignedToId) || null;
      setSelectedAssignee(matchedAssignee);

      if (previousStatus !== "completed" && nextStatus === "completed") {
        try {
          const invoice = await createInvoiceFromWorkOrder({
            id: updated.id,
            company_id: updated.company_id,
            customer_id: updated.customer_id,
            customerName: updated.customerName,
            notes: updated.notes || notes.trim(),
          });

          setSaveMessage(
            `Work order saved and invoice ${invoice.invoice_number} created.`
          );
        } catch (invoiceError) {
          console.error("Error auto-creating invoice:", invoiceError);
          setSaveMessage("Work order saved, but invoice could not be created.");
        }
      } else {
        setSaveMessage("Work order saved successfully.");
      }
    } catch (error) {
      console.error("Error saving work order:", error);
      setSaveMessage("Something went wrong while saving.");
    } finally {
      setSaving(false);
    }
  };

  const statusLabel =
    STATUS_OPTIONS.find((s) => s.value === status)?.label || status;

  const pickerOptions = getPickerOptions();

  const scheduledDateDisplay =
    workOrder?.scheduledDateISO && isISODate(String(workOrder.scheduledDateISO))
      ? buildLegacyScheduledDate(
          String(workOrder.scheduledDateISO),
          String(workOrder.scheduledTime || "")
        )
      : workOrder?.scheduledDate || "Not scheduled";

  if (!isReady || loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#f8fafc",
        }}
      >
        <ActivityIndicator />
        <Text style={{ marginTop: 12, color: "#64748b" }}>
          Loading work order...
        </Text>
      </SafeAreaView>
    );
  }

  if (!workOrder) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#f8fafc",
          padding: 24,
        }}
      >
        <Text
          style={{
            fontSize: 18,
            fontWeight: "600",
            color: "#0f172a",
            marginBottom: 8,
          }}
        >
          Work order not found
        </Text>
        <Text
          style={{
            color: "#64748b",
            textAlign: "center",
            marginBottom: 16,
          }}
        >
          You do not have access to this work order or it no longer exists.
        </Text>
        <TouchableOpacity onPress={() => router.replace("/work-orders")}>
          <Text style={{ color: "#2563eb", fontWeight: "700" }}>
            Back to Work Orders
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const assigneeDisplay = selectedAssignee
    ? `${selectedAssignee.name} (${selectedAssignee.role})`
    : workOrder.assignedToName || workOrder.assignedTo || "Unassigned";

  const baseWorkOrderTotal = safeMoneyNumber(workOrder.total);
  const revisedWorkOrderTotal = baseWorkOrderTotal + approvedChangeOrderTotal;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#f8fafc" }}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ marginBottom: 16 }}
        >
          <Text style={{ color: "#2563eb", fontWeight: "600", fontSize: 16 }}>
            ← Back to Work Orders
          </Text>
        </TouchableOpacity>

        <SectionCard title="Work Order">
          <Text
            style={{
              fontSize: 24,
              fontWeight: "700",
              color: "#0f172a",
              marginBottom: 6,
            }}
          >
            {workOrder.customerName}
          </Text>

          <Text
            style={{
              fontSize: 14,
              color: "#64748b",
              marginBottom: 12,
            }}
          >
            {workOrder.workOrderNumber || workOrder.id}
          </Text>

          <Text style={{ marginBottom: 6, color: "#0f172a" }}>
            <Text style={{ fontWeight: "600" }}>Current Status: </Text>
            {statusLabel}
          </Text>

          <Text style={{ marginBottom: 6, color: "#0f172a" }}>
            <Text style={{ fontWeight: "600" }}>Logged In As: </Text>
            {user?.fullName || "Unknown User"}
          </Text>

          <Text style={{ marginBottom: 6, color: "#0f172a" }}>
            <Text style={{ fontWeight: "600" }}>Role: </Text>
            {role || "Unknown"}
          </Text>

          <Text style={{ marginBottom: 6, color: "#0f172a" }}>
            <Text style={{ fontWeight: "600" }}>Address: </Text>
            {workOrder.location || "No location"}
          </Text>

          <Text style={{ marginBottom: 6, color: "#0f172a" }}>
            <Text style={{ fontWeight: "600" }}>Assigned To: </Text>
            {assigneeDisplay}
          </Text>

          <Text style={{ marginBottom: 6, color: "#0f172a" }}>
            <Text style={{ fontWeight: "600" }}>Scheduled: </Text>
            {scheduledDateDisplay}
          </Text>

          {workOrder.scheduledDateISO ? (
            <Text style={{ marginBottom: 6, color: "#0f172a" }}>
              <Text style={{ fontWeight: "600" }}>Date ISO: </Text>
              {workOrder.scheduledDateISO}
            </Text>
          ) : null}

          {workOrder.scheduledTime ? (
            <Text style={{ marginBottom: 6, color: "#0f172a" }}>
              <Text style={{ fontWeight: "600" }}>Time: </Text>
              {formatDisplayTimeFrom24(String(workOrder.scheduledTime))}
            </Text>
          ) : null}

          {workOrder.phone ? (
            <Text style={{ marginBottom: 6, color: "#0f172a" }}>
              <Text style={{ fontWeight: "600" }}>Phone: </Text>
              {workOrder.phone}
            </Text>
          ) : null}

          {workOrder.email ? (
            <Text style={{ marginBottom: 6, color: "#0f172a" }}>
              <Text style={{ fontWeight: "600" }}>Email: </Text>
              {workOrder.email}
            </Text>
          ) : null}

          {workOrder.total ? (
            <>
              <Text style={{ marginBottom: 6, color: "#0f172a" }}>
                <Text style={{ fontWeight: "600" }}>Base Total: </Text>
                {formatMoney(baseWorkOrderTotal)}
              </Text>

              <Text style={{ marginBottom: 6, color: "#0f172a" }}>
                <Text style={{ fontWeight: "600" }}>Approved Changes: </Text>
                {formatMoney(approvedChangeOrderTotal)}
              </Text>

              <Text style={{ marginBottom: 6, color: "#0f172a" }}>
                <Text style={{ fontWeight: "600" }}>Revised Total: </Text>
                {formatMoney(revisedWorkOrderTotal)}
              </Text>
            </>
          ) : approvedChangeOrderTotal > 0 ? (
            <Text style={{ marginBottom: 6, color: "#0f172a" }}>
              <Text style={{ fontWeight: "600" }}>Approved Changes: </Text>
              {formatMoney(approvedChangeOrderTotal)}
            </Text>
          ) : null}
        </SectionCard>

        <SectionCard title="Quick Actions">
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {canScheduleWorkOrders ? (
              <TouchableOpacity
                onPress={handleQuickSchedule}
                style={{
                  backgroundColor: "#eff6ff",
                  borderWidth: 1,
                  borderColor: "#bfdbfe",
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  marginRight: 10,
                  marginBottom: 10,
                }}
              >
                <Text style={{ color: "#1d4ed8", fontWeight: "700" }}>
                  Schedule
                </Text>
              </TouchableOpacity>
            ) : null}

            {canStartEndJob ? (
              <TouchableOpacity
                onPress={handleQuickStartJob}
                style={{
                  backgroundColor: "#eff6ff",
                  borderWidth: 1,
                  borderColor: "#bfdbfe",
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  marginRight: 10,
                  marginBottom: 10,
                }}
              >
                <Text style={{ color: "#1d4ed8", fontWeight: "700" }}>
                  Start Job
                </Text>
              </TouchableOpacity>
            ) : null}

            {canStartEndJob ? (
              <TouchableOpacity
                onPress={handleQuickEndJob}
                style={{
                  backgroundColor: "#fff7ed",
                  borderWidth: 1,
                  borderColor: "#fdba74",
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  marginRight: 10,
                  marginBottom: 10,
                }}
              >
                <Text style={{ color: "#c2410c", fontWeight: "700" }}>
                  End Job
                </Text>
              </TouchableOpacity>
            ) : null}

            {canCompleteWorkOrder ? (
              <TouchableOpacity
                onPress={handleQuickCompleteJob}
                style={{
                  backgroundColor: "#f0fdf4",
                  borderWidth: 1,
                  borderColor: "#bbf7d0",
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  marginRight: 10,
                  marginBottom: 10,
                }}
              >
                <Text style={{ color: "#166534", fontWeight: "700" }}>
                  Mark Complete
                </Text>
              </TouchableOpacity>
            ) : null}

            {canConvertInvoice ? (
              <TouchableOpacity
                onPress={handleConvertToInvoice}
                disabled={creatingInvoice}
                style={{
                  backgroundColor: "#ecfdf5",
                  borderWidth: 1,
                  borderColor: "#86efac",
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  marginRight: 10,
                  marginBottom: 10,
                  opacity: creatingInvoice ? 0.7 : 1,
                }}
              >
                <Text style={{ color: "#166534", fontWeight: "700" }}>
                  {creatingInvoice ? "Creating Invoice..." : "Convert to Invoice"}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </SectionCard>

        {canEditWorkOrder ? (
          <SectionCard title="Status">
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {STATUS_OPTIONS.map((option) => {
                const selected = status === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    onPress={() => setStatus(option.value)}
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
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </SectionCard>
        ) : (
          <SectionCard title="Status">
            <View
              style={{
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#cbd5e1",
                backgroundColor: "#f8fafc",
              }}
            >
              <Text style={{ color: "#334155", fontWeight: "600" }}>
                {statusLabel}
              </Text>
            </View>
          </SectionCard>
        )}

        {canScheduleWorkOrders || canAssignWorkOrders ? (
          <SectionCard
            title="Scheduling & Assignment"
            onLayout={(event) => {
              setSchedulingSectionY(event.nativeEvent.layout.y);
            }}
          >
            <View
              style={{
                backgroundColor: "#f8fafc",
                borderRadius: 12,
                padding: 14,
                borderWidth: 1,
                borderColor: "#e2e8f0",
                marginBottom: 16,
              }}
            >
              <Text
                style={{ color: "#0f172a", fontWeight: "700", marginBottom: 6 }}
              >
                Start: <Text style={{ fontWeight: "500" }}>{startSummary}</Text>
              </Text>
              <Text style={{ color: "#0f172a", fontWeight: "700" }}>
                End: <Text style={{ fontWeight: "500" }}>{endSummary}</Text>
              </Text>
            </View>

            {canScheduleWorkOrders ? (
              <>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#e2e8f0",
                    borderRadius: 14,
                    padding: 14,
                    marginBottom: 14,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "700",
                      color: "#0f172a",
                      marginBottom: 10,
                    }}
                  >
                    Start
                  </Text>

                  <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                    <SelectorBox
                      label="Month"
                      value={startParts.month}
                      onPress={() => setPickerType("startMonth")}
                    />
                    <SelectorBox
                      label="Day"
                      value={startParts.day}
                      onPress={() => setPickerType("startDay")}
                    />
                    <SelectorBox
                      label="Year"
                      value={startParts.year}
                      onPress={() => setPickerType("startYear")}
                    />
                    <SelectorBox
                      label="Hour"
                      value={startParts.hour}
                      onPress={() => setPickerType("startHour")}
                    />
                    <SelectorBox
                      label="Minute"
                      value={startParts.minute}
                      onPress={() => setPickerType("startMinute")}
                    />
                    <SelectorBox
                      label="AM/PM"
                      value={startParts.amPm}
                      onPress={() => setPickerType("startAmPm")}
                    />
                  </View>
                </View>

                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#e2e8f0",
                    borderRadius: 14,
                    padding: 14,
                    marginBottom: 14,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "700",
                      color: "#0f172a",
                      marginBottom: 10,
                    }}
                  >
                    End
                  </Text>

                  <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                    <SelectorBox
                      label="Month"
                      value={endParts.month}
                      onPress={() => setPickerType("endMonth")}
                    />
                    <SelectorBox
                      label="Day"
                      value={endParts.day}
                      onPress={() => setPickerType("endDay")}
                    />
                    <SelectorBox
                      label="Year"
                      value={endParts.year}
                      onPress={() => setPickerType("endYear")}
                    />
                    <SelectorBox
                      label="Hour"
                      value={endParts.hour}
                      onPress={() => setPickerType("endHour")}
                    />
                    <SelectorBox
                      label="Minute"
                      value={endParts.minute}
                      onPress={() => setPickerType("endMinute")}
                    />
                    <SelectorBox
                      label="AM/PM"
                      value={endParts.amPm}
                      onPress={() => setPickerType("endAmPm")}
                    />
                  </View>
                </View>
              </>
            ) : null}

            {scheduleError ? (
              <View
                style={{
                  backgroundColor: "#fef2f2",
                  borderWidth: 1,
                  borderColor: "#fecaca",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 14,
                }}
              >
                <Text style={{ color: "#b91c1c", fontWeight: "600" }}>
                  {scheduleError}
                </Text>
              </View>
            ) : null}

            {canScheduleWorkOrders ? (
              <TouchableOpacity
                onPress={handleResetSchedule}
                style={{
                  alignSelf: "flex-start",
                  borderWidth: 1,
                  borderColor: "#cbd5e1",
                  borderRadius: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  marginBottom: 14,
                }}
              >
                <Text style={{ color: "#334155", fontWeight: "600" }}>
                  Reset Schedule
                </Text>
              </TouchableOpacity>
            ) : null}

            <Text
              style={{
                fontWeight: "700",
                fontSize: 16,
                marginBottom: 8,
                color: "#0f172a",
              }}
            >
              Assign To
            </Text>

            {canAssignWorkOrders ? (
              <TouchableOpacity
                onPress={() => setAssigneeModalVisible(true)}
                style={{
                  backgroundColor: "#ffffff",
                  borderWidth: 1,
                  borderColor: "#cbd5e1",
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                }}
              >
                <Text style={{ color: "#0f172a", fontSize: 16 }}>
                  {assigneeDisplay}
                </Text>
              </TouchableOpacity>
            ) : (
              <View
                style={{
                  backgroundColor: "#f8fafc",
                  borderRadius: 12,
                  padding: 14,
                  borderWidth: 1,
                  borderColor: "#e2e8f0",
                }}
              >
                <Text style={{ color: "#334155", lineHeight: 22 }}>
                  {assigneeDisplay}
                </Text>
              </View>
            )}
          </SectionCard>
        ) : (
          <SectionCard title="Schedule & Assignment">
            <View
              style={{
                backgroundColor: "#f8fafc",
                borderRadius: 12,
                padding: 14,
                borderWidth: 1,
                borderColor: "#e2e8f0",
                marginBottom: 14,
              }}
            >
              <Text
                style={{
                  color: "#0f172a",
                  fontWeight: "700",
                  marginBottom: 8,
                }}
              >
                Scheduled Time
              </Text>
              <Text style={{ color: "#334155", lineHeight: 22 }}>
                {scheduledDateDisplay}
              </Text>
            </View>

            <View
              style={{
                backgroundColor: "#f8fafc",
                borderRadius: 12,
                padding: 14,
                borderWidth: 1,
                borderColor: "#e2e8f0",
              }}
            >
              <Text
                style={{
                  color: "#0f172a",
                  fontWeight: "700",
                  marginBottom: 8,
                }}
              >
                Assigned To
              </Text>
              <Text style={{ color: "#334155", lineHeight: 22 }}>
                {assigneeDisplay}
              </Text>
            </View>
          </SectionCard>
        )}

        <SectionCard
          title="Change Orders"
          rightAction={
            <TouchableOpacity
              onPress={handleOpenNewChangeOrder}
              style={{
                backgroundColor: "#2563eb",
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
              }}
            >
              <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                New Change Order
              </Text>
            </TouchableOpacity>
          }
        >
          <View
            style={{
              backgroundColor: "#f8fafc",
              borderRadius: 12,
              padding: 14,
              borderWidth: 1,
              borderColor: "#e2e8f0",
              marginBottom: 14,
            }}
          >
            <Text style={{ color: "#0f172a", marginBottom: 6 }}>
              <Text style={{ fontWeight: "700" }}>Approved Change Orders: </Text>
              {formatMoney(approvedChangeOrderTotal)}
            </Text>
            <Text style={{ color: "#475569" }}>
              {changeOrders.length} total change order
              {changeOrders.length === 1 ? "" : "s"} linked to this work order
            </Text>
          </View>

          {changeOrders.length === 0 ? (
            <View
              style={{
                borderWidth: 1,
                borderColor: "#e2e8f0",
                borderStyle: "dashed",
                borderRadius: 12,
                padding: 16,
                backgroundColor: "#ffffff",
              }}
            >
              <Text
                style={{
                  color: "#64748b",
                  marginBottom: 10,
                  lineHeight: 22,
                }}
              >
                No change orders yet for this work order.
              </Text>
              <TouchableOpacity
                onPress={handleOpenNewChangeOrder}
                style={{
                  alignSelf: "flex-start",
                  borderWidth: 1,
                  borderColor: "#bfdbfe",
                  backgroundColor: "#eff6ff",
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                }}
              >
                <Text style={{ color: "#1d4ed8", fontWeight: "700" }}>
                  Create First Change Order
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            changeOrders.map((changeOrder) => {
              const statusColors = getChangeOrderStatusColors(changeOrder.status);

              return (
                <TouchableOpacity
                  key={changeOrder.id}
                  onPress={() => handleOpenChangeOrder(changeOrder.id)}
                  style={{
                    borderWidth: 1,
                    borderColor: "#e2e8f0",
                    borderRadius: 14,
                    padding: 14,
                    marginBottom: 12,
                    backgroundColor: "#ffffff",
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      marginBottom: 8,
                    }}
                  >
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: "700",
                          color: "#0f172a",
                          marginBottom: 4,
                        }}
                      >
                        {changeOrder.title || "Untitled Change Order"}
                      </Text>
                      <Text style={{ color: "#64748b", fontSize: 13 }}>
                        {changeOrder.change_order_number || changeOrder.id}
                      </Text>
                    </View>

                    <View
                      style={{
                        backgroundColor: statusColors.bg,
                        borderColor: statusColors.border,
                        borderWidth: 1,
                        borderRadius: 999,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                      }}
                    >
                      <Text
                        style={{
                          color: statusColors.text,
                          fontWeight: "700",
                          fontSize: 12,
                          textTransform: "uppercase",
                        }}
                      >
                        {changeOrder.status || "draft"}
                      </Text>
                    </View>
                  </View>

                  {changeOrder.description ? (
                    <Text
                      style={{
                        color: "#334155",
                        lineHeight: 22,
                        marginBottom: 10,
                      }}
                      numberOfLines={2}
                    >
                      {changeOrder.description}
                    </Text>
                  ) : null}

                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: "#64748b",
                        fontSize: 13,
                        marginRight: 12,
                      }}
                    >
                      Updated {formatDateShort(changeOrder.updated_at)}
                    </Text>
                    <Text
                      style={{
                        color: "#0f172a",
                        fontWeight: "700",
                        fontSize: 15,
                      }}
                    >
                      {formatMoney(changeOrder.total ?? changeOrder.amount)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </SectionCard>

        <SectionCard title={canEditWorkOrder ? "Notes" : "Job Notes"}>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder={canEditWorkOrder ? "Add internal notes" : "Add job notes"}
            placeholderTextColor="#94a3b8"
            multiline
            textAlignVertical="top"
            style={{
              backgroundColor: "#ffffff",
              borderWidth: 1,
              borderColor: "#cbd5e1",
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              minHeight: 140,
              fontSize: 16,
              color: "#0f172a",
            }}
          />
        </SectionCard>

        {saveMessage ? (
          <View
            style={{
              backgroundColor:
                saveMessage.toLowerCase().includes("created") ||
                saveMessage.toLowerCase().includes("success")
                  ? "#ecfdf5"
                  : "#eff6ff",
              borderWidth: 1,
              borderColor:
                saveMessage.toLowerCase().includes("created") ||
                saveMessage.toLowerCase().includes("success")
                  ? "#bbf7d0"
                  : "#bfdbfe",
              borderRadius: 12,
              padding: 12,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                color:
                  saveMessage.toLowerCase().includes("created") ||
                  saveMessage.toLowerCase().includes("success")
                    ? "#166534"
                    : "#1d4ed8",
                fontWeight: "600",
              }}
            >
              {saveMessage}
            </Text>
          </View>
        ) : null}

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
          <Text
            style={{
              color: "#ffffff",
              fontWeight: "700",
              fontSize: 16,
            }}
          >
            {saving ? "Saving..." : "Save Work Order"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={pickerType !== null && canScheduleWorkOrders}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerType(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.4)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: "#ffffff",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              maxHeight: "70%",
              paddingTop: 16,
              paddingHorizontal: 16,
              paddingBottom: 24,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "700",
                  color: "#0f172a",
                }}
              >
                {pickerType ? pickerTitleMap[pickerType] : "Select"}
              </Text>

              <TouchableOpacity onPress={() => setPickerType(null)}>
                <Text
                  style={{ color: "#2563eb", fontWeight: "700", fontSize: 16 }}
                >
                  Close
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {pickerOptions.map((option) => (
                <TouchableOpacity
                  key={option}
                  onPress={() => applyPickerValue(option)}
                  style={{
                    paddingVertical: 14,
                    paddingHorizontal: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: "#e2e8f0",
                  }}
                >
                  <Text style={{ fontSize: 16, color: "#0f172a" }}>
                    {option}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={assigneeModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAssigneeModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.4)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: "#ffffff",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              maxHeight: "70%",
              paddingTop: 16,
              paddingHorizontal: 16,
              paddingBottom: 24,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "700",
                  color: "#0f172a",
                }}
              >
                Select Assignee
              </Text>

              <TouchableOpacity onPress={() => setAssigneeModalVisible(false)}>
                <Text
                  style={{ color: "#2563eb", fontWeight: "700", fontSize: 16 }}
                >
                  Close
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                onPress={() => {
                  setSelectedAssignee(null);
                  setAssigneeModalVisible(false);
                }}
                style={{
                  paddingVertical: 14,
                  paddingHorizontal: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: "#e2e8f0",
                }}
              >
                <Text
                  style={{
                    fontSize: 16,
                    color: "#0f172a",
                    fontWeight: "600",
                  }}
                >
                  Unassigned
                </Text>
              </TouchableOpacity>

              {teamMembers.map((member) => (
                <TouchableOpacity
                  key={member.id}
                  onPress={() => {
                    setSelectedAssignee(member);
                    setAssigneeModalVisible(false);
                  }}
                  style={{
                    paddingVertical: 14,
                    paddingHorizontal: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: "#e2e8f0",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      color: "#0f172a",
                      fontWeight: "600",
                    }}
                  >
                    {member.name}
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      color: "#64748b",
                      marginTop: 4,
                    }}
                  >
                    {member.role}
                    {member.email ? ` • ${member.email}` : ""}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}