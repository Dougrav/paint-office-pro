import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import * as workOrdersLib from "@/lib/workOrders";
import * as employeesLib from "@/lib/employees";
import * as subcontractorsLib from "@/lib/subcontractors";

type WorkOrderLike = {
  id?: string;
  customerName?: string;
  description?: string;
  title?: string;
  status?: string;
  scheduledDate?: string;
  scheduledDateISO?: string;
  scheduledTime?: string;
  location?: string;

  assignedTo?: string;
  assignedToName?: string;

  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  employeeId?: string;
  employeeName?: string;

  assignedSubcontractorId?: string;
  assignedSubcontractorName?: string;
  subcontractorId?: string;
  subcontractorName?: string;
};

type EmployeeLike = {
  id?: string;
  name?: string;
  fullName?: string;
  role?: string;
  title?: string;
  status?: string;
};

type SubcontractorLike = {
  id?: string;
  name?: string;
  fullName?: string;
  companyName?: string;
  company?: string;
  tradeType?: string;
  trade?: string;
  serviceType?: string;
  status?: string;
};

type ViewMode = "week" | "month";
type CrewLaneType = "employee" | "subcontractor" | "generic" | "unassigned";

type CrewLane = {
  id: string;
  label: string;
  type: CrewLaneType;
  entityId?: string;
  subtitle?: string;
};

function normalizeText(value: unknown) {
  return String(value || "").trim();
}

function normalizeLower(value: unknown) {
  return normalizeText(value).toLowerCase();
}

function toISODate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function startOfWeek(date: Date) {
  const result = new Date(date);
  const day = result.getDay();
  result.setHours(12, 0, 0, 0);
  result.setDate(result.getDate() - day);
  return result;
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

function formatMonthYear(date: Date) {
  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

function formatWeekRange(date: Date) {
  const start = startOfWeek(date);
  const end = addDays(start, 6);

  const sameMonth = start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();

  if (sameMonth && sameYear) {
    return `${start.toLocaleDateString(undefined, {
      month: "long",
    })} ${start.getDate()}–${end.getDate()}, ${start.getFullYear()}`;
  }

  if (sameYear) {
    return `${start.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    })} – ${end.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    })}`;
  }

  return `${start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })} – ${end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

function formatDayHeader(date: Date) {
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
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

function formatDateLabel(isoDate?: string) {
  const value = normalizeText(isoDate);
  if (!value) return "Unscheduled";

  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00`)
    : new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getWorkOrderTitle(item: WorkOrderLike) {
  return (
    normalizeText(item?.customerName) ||
    normalizeText(item?.title) ||
    normalizeText(item?.description) ||
    "Work Order"
  );
}

function getScheduleKey(item: WorkOrderLike) {
  const iso = normalizeText(item?.scheduledDateISO);
  if (iso) return iso;

  const fallback = normalizeText(item?.scheduledDate);
  if (/^\d{4}-\d{2}-\d{2}$/.test(fallback)) return fallback;

  return "unscheduled";
}

function getStatusLabel(status?: string) {
  return normalizeText(status || "pending").replace(/-/g, " ");
}

function compareByTimeThenTitle(a: WorkOrderLike, b: WorkOrderLike) {
  const aTime = normalizeText(a?.scheduledTime);
  const bTime = normalizeText(b?.scheduledTime);
  const timeCompare = aTime.localeCompare(bTime);
  if (timeCompare !== 0) return timeCompare;
  return getWorkOrderTitle(a).localeCompare(getWorkOrderTitle(b));
}

function getEmployeeName(employee: EmployeeLike) {
  return (
    normalizeText(employee?.name) ||
    normalizeText(employee?.fullName) ||
    "Employee"
  );
}

function getEmployeeSubtitle(employee: EmployeeLike) {
  return normalizeText(employee?.title) || normalizeText(employee?.role);
}

function getSubcontractorName(sub: SubcontractorLike) {
  return (
    normalizeText(sub?.name) ||
    normalizeText(sub?.fullName) ||
    normalizeText(sub?.companyName) ||
    normalizeText(sub?.company) ||
    "Subcontractor"
  );
}

function getSubcontractorSubtitle(sub: SubcontractorLike) {
  return (
    normalizeText(sub?.tradeType) ||
    normalizeText(sub?.trade) ||
    normalizeText(sub?.serviceType) ||
    normalizeText(sub?.companyName) ||
    normalizeText(sub?.company)
  );
}

function getCrewLaneFromWorkOrder(item: WorkOrderLike): CrewLane {
  const employeeName =
    normalizeText(item?.assignedEmployeeName) || normalizeText(item?.employeeName);
  const employeeId =
    normalizeText(item?.assignedEmployeeId) || normalizeText(item?.employeeId);

  if (employeeName || employeeId) {
    return {
      id: employeeId || `employee:${employeeName.toLowerCase()}`,
      label: employeeName || "Employee",
      type: "employee",
      entityId: employeeId || undefined,
    };
  }

  const subcontractorName =
    normalizeText(item?.assignedSubcontractorName) ||
    normalizeText(item?.subcontractorName);
  const subcontractorId =
    normalizeText(item?.assignedSubcontractorId) ||
    normalizeText(item?.subcontractorId);

  if (subcontractorName || subcontractorId) {
    return {
      id: subcontractorId || `subcontractor:${subcontractorName.toLowerCase()}`,
      label: subcontractorName || "Subcontractor",
      type: "subcontractor",
      entityId: subcontractorId || undefined,
    };
  }

  const assignedName = normalizeText(item?.assignedToName);
  const assignedTo = normalizeText(item?.assignedTo);

  if (assignedName || assignedTo) {
    return {
      id: assignedTo || `assigned:${assignedName.toLowerCase()}`,
      label: assignedName || assignedTo,
      type: "generic",
      entityId: assignedTo || undefined,
    };
  }

  return {
    id: "unassigned",
    label: "Unassigned",
    type: "unassigned",
  };
}

export default function ScheduleScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [workOrders, setWorkOrders] = useState<WorkOrderLike[]>([]);
  const [employees, setEmployees] = useState<EmployeeLike[]>([]);
  const [subcontractors, setSubcontractors] = useState<SubcontractorLike[]>([]);

  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [currentDate, setCurrentDate] = useState(new Date());

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [workOrdersRaw, employeesRaw, subcontractorsRaw] = await Promise.all([
        typeof (workOrdersLib as any).loadWorkOrders === "function"
          ? (workOrdersLib as any).loadWorkOrders()
          : Promise.resolve([]),
        typeof (employeesLib as any).loadEmployees === "function"
          ? (employeesLib as any).loadEmployees()
          : Promise.resolve([]),
        typeof (subcontractorsLib as any).loadSubcontractors === "function"
          ? (subcontractorsLib as any).loadSubcontractors()
          : Promise.resolve([]),
      ]);

      setWorkOrders(Array.isArray(workOrdersRaw) ? workOrdersRaw : []);
      setEmployees(Array.isArray(employeesRaw) ? employeesRaw : []);
      setSubcontractors(Array.isArray(subcontractorsRaw) ? subcontractorsRaw : []);
    } catch (error) {
      console.error("Failed to load schedule:", error);
      Alert.alert("Error", "Could not load schedule.");
      setWorkOrders([]);
      setEmployees([]);
      setSubcontractors([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshData = useCallback(async () => {
    try {
      setRefreshing(true);

      const [workOrdersRaw, employeesRaw, subcontractorsRaw] = await Promise.all([
        typeof (workOrdersLib as any).loadWorkOrders === "function"
          ? (workOrdersLib as any).loadWorkOrders()
          : Promise.resolve([]),
        typeof (employeesLib as any).loadEmployees === "function"
          ? (employeesLib as any).loadEmployees()
          : Promise.resolve([]),
        typeof (subcontractorsLib as any).loadSubcontractors === "function"
          ? (subcontractorsLib as any).loadSubcontractors()
          : Promise.resolve([]),
      ]);

      setWorkOrders(Array.isArray(workOrdersRaw) ? workOrdersRaw : []);
      setEmployees(Array.isArray(employeesRaw) ? employeesRaw : []);
      setSubcontractors(Array.isArray(subcontractorsRaw) ? subcontractorsRaw : []);
    } catch (error) {
      console.error("Failed to refresh schedule:", error);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const groupedByDate = useMemo(() => {
    const map: Record<string, WorkOrderLike[]> = {};

    for (const item of workOrders) {
      const key = getScheduleKey(item);
      if (!map[key]) map[key] = [];
      map[key].push(item);
    }

    Object.keys(map).forEach((key) => {
      map[key].sort(compareByTimeThenTitle);
    });

    return map;
  }, [workOrders]);

  const crewLanes = useMemo(() => {
    const laneMap: Record<string, CrewLane> = {};

    for (const employee of employees) {
      const id = normalizeText(employee?.id);
      const label = getEmployeeName(employee);
      laneMap[id || `employee:${label.toLowerCase()}`] = {
        id: id || `employee:${label.toLowerCase()}`,
        label,
        type: "employee",
        entityId: id || undefined,
        subtitle: getEmployeeSubtitle(employee) || undefined,
      };
    }

    for (const subcontractor of subcontractors) {
      const id = normalizeText(subcontractor?.id);
      const label = getSubcontractorName(subcontractor);
      laneMap[id || `subcontractor:${label.toLowerCase()}`] = {
        id: id || `subcontractor:${label.toLowerCase()}`,
        label,
        type: "subcontractor",
        entityId: id || undefined,
        subtitle: getSubcontractorSubtitle(subcontractor) || undefined,
      };
    }

    for (const workOrder of workOrders) {
      const lane = getCrewLaneFromWorkOrder(workOrder);
      if (!laneMap[lane.id]) {
        laneMap[lane.id] = lane;
      }
    }

    const lanes = Object.values(laneMap).sort((a, b) => {
      if (a.type === "employee" && b.type !== "employee") return -1;
      if (a.type !== "employee" && b.type === "employee") return 1;
      if (a.type === "subcontractor" && b.type === "generic") return -1;
      if (a.type === "generic" && b.type === "subcontractor") return 1;
      if (a.id === "unassigned") return 1;
      if (b.id === "unassigned") return -1;
      return a.label.localeCompare(b.label);
    });

    if (!lanes.find((lane) => lane.id === "unassigned")) {
      lanes.push({
        id: "unassigned",
        label: "Unassigned",
        type: "unassigned",
      });
    }

    return lanes;
  }, [employees, subcontractors, workOrders]);

  const weekDates = useMemo(() => {
    const start = startOfWeek(currentDate);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }, [currentDate]);

  const weekDateKeys = useMemo(() => weekDates.map((date) => toISODate(date)), [weekDates]);

  const weekGrid = useMemo(() => {
    const grid: Record<string, Record<string, WorkOrderLike[]>> = {};

    for (const lane of crewLanes) {
      grid[lane.id] = {};
      for (const dateKey of weekDateKeys) {
        grid[lane.id][dateKey] = [];
      }
    }

    for (const item of workOrders) {
      const dateKey = getScheduleKey(item);
      if (!weekDateKeys.includes(dateKey)) continue;

      const lane = getCrewLaneFromWorkOrder(item);

      if (!grid[lane.id]) {
        grid[lane.id] = {};
        for (const key of weekDateKeys) {
          grid[lane.id][key] = [];
        }
      }

      grid[lane.id][dateKey].push(item);
    }

    Object.keys(grid).forEach((laneId) => {
      Object.keys(grid[laneId]).forEach((dateKey) => {
        grid[laneId][dateKey].sort(compareByTimeThenTitle);
      });
    });

    return grid;
  }, [crewLanes, weekDateKeys, workOrders]);

  const monthGridDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
    const lastOfMonth = new Date(year, month + 1, 0, 12, 0, 0, 0);

    const gridStart = startOfWeek(firstOfMonth);
    const endWeekStart = startOfWeek(lastOfMonth);
    const gridEnd = addDays(endWeekStart, 6);

    const days: Date[] = [];
    let cursor = new Date(gridStart);

    while (cursor <= gridEnd) {
      days.push(new Date(cursor));
      cursor = addDays(cursor, 1);
    }

    return days;
  }, [currentDate]);

  const unscheduledItems = useMemo(() => groupedByDate["unscheduled"] || [], [groupedByDate]);

  const weekScheduledCount = useMemo(() => {
    let total = 0;
    for (const dateKey of weekDateKeys) {
      total += (groupedByDate[dateKey] || []).length;
    }
    return total;
  }, [groupedByDate, weekDateKeys]);

  const goPrevious = useCallback(() => {
    setCurrentDate((prev) =>
      viewMode === "week" ? addDays(prev, -7) : addMonths(prev, -1)
    );
  }, [viewMode]);

  const goNext = useCallback(() => {
    setCurrentDate((prev) =>
      viewMode === "week" ? addDays(prev, 7) : addMonths(prev, 1)
    );
  }, [viewMode]);

  const goToday = useCallback(() => {
    setCurrentDate(new Date());
  }, []);

  const openWorkOrder = useCallback(
    (item: WorkOrderLike) => {
      const id = normalizeText(item?.id);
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

  const openCrew = useCallback(
    (lane: CrewLane) => {
      if (lane.type === "unassigned") {
        Alert.alert("Unassigned", "This lane does not have a crew record yet.");
        return;
      }

      if (lane.type === "employee") {
        if (!lane.entityId) {
          Alert.alert("Missing Employee ID", "This employee does not have an ID yet.");
          return;
        }

        router.push({
          pathname: "/employees/[id]",
          params: { id: lane.entityId },
        });
        return;
      }

      if (lane.type === "subcontractor") {
        if (!lane.entityId) {
          Alert.alert(
            "Missing Subcontractor ID",
            "This subcontractor does not have an ID yet."
          );
          return;
        }

        router.push({
          pathname: "/subcontractors/[id]",
          params: { id: lane.entityId },
        });
        return;
      }

      Alert.alert(
        "Assignment Only",
        `This lane is based on assignment text only. Create a real employee or subcontractor record for "${lane.label}" to make it editable.`
      );
    },
    [router]
  );

  const renderJobCard = useCallback(
    (item: WorkOrderLike, compact?: boolean) => {
      const title = getWorkOrderTitle(item);
      const time = formatTimeLabel(item?.scheduledTime);
      const status = getStatusLabel(item?.status);
      const address = normalizeText(item?.location);

      return (
        <TouchableOpacity
          key={normalizeText(item?.id) || `${title}-${time}-${status}`}
          style={[styles.jobCard, compact && styles.jobCardCompact]}
          onPress={() => openWorkOrder(item)}
        >
          {!!time && <Text style={styles.jobTime}>{time}</Text>}
          <Text style={styles.jobTitle} numberOfLines={compact ? 2 : 3}>
            {title}
          </Text>
          <Text style={styles.jobStatus} numberOfLines={1}>
            {status}
          </Text>
          {!compact && !!address && (
            <Text style={styles.jobAddress} numberOfLines={2}>
              {address}
            </Text>
          )}
        </TouchableOpacity>
      );
    },
    [openWorkOrder]
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refreshData} />
        }
      >
        <View style={styles.container}>
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroTextWrap}>
                <Text style={styles.title}>Crew Schedule</Text>
                <Text style={styles.subtitle}>
                  Employees and subcontractors now show as first-class schedule rows.
                  Tap a name to open and edit that record. Tap a job to open the work order.
                </Text>
              </View>

              <View style={styles.modeSwitch}>
                <TouchableOpacity
                  style={[
                    styles.modeButton,
                    viewMode === "week" && styles.modeButtonActive,
                  ]}
                  onPress={() => setViewMode("week")}
                >
                  <Text
                    style={[
                      styles.modeButtonText,
                      viewMode === "week" && styles.modeButtonTextActive,
                    ]}
                  >
                    Week
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modeButton,
                    viewMode === "month" && styles.modeButtonActive,
                  ]}
                  onPress={() => setViewMode("month")}
                >
                  <Text
                    style={[
                      styles.modeButtonText,
                      viewMode === "month" && styles.modeButtonTextActive,
                    ]}
                  >
                    Month
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{employees.length}</Text>
                <Text style={styles.statLabel}>Employees</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{subcontractors.length}</Text>
                <Text style={styles.statLabel}>Subcontractors</Text>
              </View>

              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{weekScheduledCount}</Text>
                <Text style={styles.statLabel}>Scheduled This Week</Text>
              </View>
            </View>
          </View>

          <View style={styles.navCard}>
            <View style={styles.navRow}>
              <TouchableOpacity style={styles.navButton} onPress={goPrevious}>
                <Text style={styles.navButtonText}>Previous</Text>
              </TouchableOpacity>

              <View style={styles.navCenter}>
                <Text style={styles.navTitle}>
                  {viewMode === "week"
                    ? formatWeekRange(currentDate)
                    : formatMonthYear(currentDate)}
                </Text>
              </View>

              <TouchableOpacity style={styles.navButton} onPress={goNext}>
                <Text style={styles.navButtonText}>Next</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.todayButton} onPress={goToday}>
              <Text style={styles.todayButtonText}>Today</Text>
            </TouchableOpacity>
          </View>

          {viewMode === "week" ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Weekly Crew Board</Text>

              {loading ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>Loading schedule...</Text>
                </View>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View>
                    <View style={styles.weekHeaderRow}>
                      <View style={styles.crewHeaderCell}>
                        <Text style={styles.crewHeaderText}>Crew</Text>
                      </View>

                      {weekDates.map((date) => {
                        const key = toISODate(date);
                        const count = (groupedByDate[key] || []).length;

                        return (
                          <View key={key} style={styles.dayHeaderCell}>
                            <Text style={styles.dayHeaderTitle}>
                              {formatDayHeader(date)}
                            </Text>
                            <Text style={styles.dayHeaderSubtext}>
                              {count} job{count === 1 ? "" : "s"}
                            </Text>
                          </View>
                        );
                      })}
                    </View>

                    {crewLanes.map((lane) => (
                      <View key={lane.id} style={styles.weekLaneRow}>
                        <TouchableOpacity
                          style={[
                            styles.crewNameCell,
                            lane.type !== "unassigned" && styles.crewNameCellLink,
                          ]}
                          disabled={lane.type === "unassigned"}
                          onPress={() => openCrew(lane)}
                        >
                          <Text
                            style={[
                              styles.crewNameText,
                              lane.type !== "unassigned" && styles.crewNameTextLink,
                            ]}
                            numberOfLines={2}
                          >
                            {lane.label}
                          </Text>

                          {!!lane.subtitle && (
                            <Text style={styles.crewSubtitle} numberOfLines={2}>
                              {lane.subtitle}
                            </Text>
                          )}

                          {lane.type !== "unassigned" && (
                            <Text style={styles.crewOpenHint}>Open / Edit</Text>
                          )}
                        </TouchableOpacity>

                        {weekDateKeys.map((dateKey) => {
                          const items = weekGrid[lane.id]?.[dateKey] || [];

                          return (
                            <View
                              key={`${lane.id}-${dateKey}`}
                              style={styles.dayBodyCell}
                            >
                              {items.length === 0 ? (
                                <View style={styles.emptySlot}>
                                  <Text style={styles.emptySlotText}>—</Text>
                                </View>
                              ) : (
                                items.map((item) => renderJobCard(item, true))
                              )}
                            </View>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                </ScrollView>
              )}
            </View>
          ) : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Monthly Calendar</Text>

              {loading ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>Loading schedule...</Text>
                </View>
              ) : (
                <View style={styles.monthCard}>
                  <View style={styles.monthWeekdayRow}>
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                      <View key={day} style={styles.monthWeekdayCell}>
                        <Text style={styles.monthWeekdayText}>{day}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.monthGrid}>
                    {monthGridDays.map((date) => {
                      const iso = toISODate(date);
                      const items = groupedByDate[iso] || [];
                      const isCurrentMonth = date.getMonth() === currentDate.getMonth();

                      const laneCounts: Record<string, number> = {};
                      for (const item of items) {
                        const lane = getCrewLaneFromWorkOrder(item);
                        laneCounts[lane.label] = (laneCounts[lane.label] || 0) + 1;
                      }

                      const laneSummaries = Object.entries(laneCounts)
                        .sort((a, b) => a[0].localeCompare(b[0]))
                        .slice(0, 3);

                      return (
                        <View
                          key={iso}
                          style={[
                            styles.monthCell,
                            !isCurrentMonth && styles.monthCellMuted,
                          ]}
                        >
                          <Text
                            style={[
                              styles.monthDateText,
                              !isCurrentMonth && styles.monthDateTextMuted,
                            ]}
                          >
                            {date.getDate()}
                          </Text>

                          {items.length === 0 ? null : (
                            <>
                              <Text style={styles.monthCountText}>
                                {items.length} job{items.length === 1 ? "" : "s"}
                              </Text>

                              {laneSummaries.map(([label, count]) => (
                                <Text key={`${iso}-${label}`} style={styles.monthLaneText}>
                                  {label}: {count}
                                </Text>
                              ))}

                              {Object.keys(laneCounts).length > 3 && (
                                <Text style={styles.monthMoreText}>
                                  +{Object.keys(laneCounts).length - 3} more crews
                                </Text>
                              )}
                            </>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Unscheduled Work Orders</Text>

            {unscheduledItems.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>
                  No unscheduled work orders right now.
                </Text>
              </View>
            ) : (
              unscheduledItems.map((item) => renderJobCard(item, false))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Crew Summary</Text>

            <View style={styles.card}>
              {crewLanes.map((lane) => {
                const total = workOrders.filter(
                  (item) => getCrewLaneFromWorkOrder(item).id === lane.id
                ).length;

                const RowComponent =
                  lane.type === "unassigned" ? View : TouchableOpacity;

                return (
                  <RowComponent
                    key={lane.id}
                    style={styles.summaryRow}
                    {...(lane.type === "unassigned"
                      ? {}
                      : { onPress: () => openCrew(lane) })}
                  >
                    <View style={styles.summaryLeft}>
                      <Text
                        style={[
                          styles.summaryLabel,
                          lane.type !== "unassigned" && styles.summaryLabelLink,
                        ]}
                      >
                        {lane.label}
                      </Text>
                      {!!lane.subtitle && (
                        <Text style={styles.summarySubLabel}>{lane.subtitle}</Text>
                      )}
                    </View>

                    <Text style={styles.summaryValue}>
                      {total} work order{total === 1 ? "" : "s"}
                    </Text>
                  </RowComponent>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>People with No Assigned Work</Text>

            <View style={styles.card}>
              {crewLanes.filter((lane) => {
                if (lane.type === "unassigned") return false;
                const total = workOrders.filter(
                  (item) => getCrewLaneFromWorkOrder(item).id === lane.id
                ).length;
                return total === 0;
              }).length === 0 ? (
                <Text style={styles.emptyText}>Everyone has at least one assigned job.</Text>
              ) : (
                crewLanes
                  .filter((lane) => {
                    if (lane.type === "unassigned") return false;
                    const total = workOrders.filter(
                      (item) => getCrewLaneFromWorkOrder(item).id === lane.id
                    ).length;
                    return total === 0;
                  })
                  .map((lane) => (
                    <TouchableOpacity
                      key={`empty-${lane.id}`}
                      style={styles.emptyCrewRow}
                      onPress={() => openCrew(lane)}
                    >
                      <View>
                        <Text style={styles.summaryLabelLink}>{lane.label}</Text>
                        {!!lane.subtitle && (
                          <Text style={styles.summarySubLabel}>{lane.subtitle}</Text>
                        )}
                      </View>
                      <Text style={styles.emptyCrewHint}>Open / Edit</Text>
                    </TouchableOpacity>
                  ))
              )}
            </View>
          </View>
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
  container: {
    padding: 16,
    gap: 16,
  },
  heroCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  heroTopRow: {
    gap: 14,
  },
  heroTextWrap: {
    gap: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#111827",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 21,
    color: "#6B7280",
  },
  modeSwitch: {
    flexDirection: "row",
    alignSelf: "flex-start",
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  modeButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  modeButtonActive: {
    backgroundColor: "#111827",
  },
  modeButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  modeButtonTextActive: {
    color: "#FFFFFF",
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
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
  navCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    gap: 12,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  navButton: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  navButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  navCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  navTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
  },
  todayButton: {
    alignSelf: "center",
    backgroundColor: "#EEF2FF",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  todayButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#3730A3",
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  weekHeaderRow: {
    flexDirection: "row",
  },
  crewHeaderCell: {
    width: 170,
    minHeight: 58,
    backgroundColor: "#111827",
    borderTopLeftRadius: 14,
    borderWidth: 1,
    borderColor: "#1F2937",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  crewHeaderText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  dayHeaderCell: {
    width: 180,
    minHeight: 58,
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "#1F2937",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  dayHeaderTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  dayHeaderSubtext: {
    marginTop: 2,
    color: "#D1D5DB",
    fontSize: 12,
  },
  weekLaneRow: {
    flexDirection: "row",
  },
  crewNameCell: {
    width: 170,
    minHeight: 120,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 12,
    justifyContent: "center",
  },
  crewNameCellLink: {
    backgroundColor: "#EFF6FF",
  },
  crewNameText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  crewNameTextLink: {
    color: "#1D4ED8",
  },
  crewSubtitle: {
    marginTop: 4,
    fontSize: 12,
    color: "#6B7280",
  },
  crewOpenHint: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "600",
    color: "#2563EB",
  },
  dayBodyCell: {
    width: 180,
    minHeight: 120,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    padding: 8,
    gap: 8,
  },
  emptySlot: {
    flex: 1,
    minHeight: 70,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FAFAFA",
  },
  emptySlotText: {
    color: "#9CA3AF",
    fontSize: 18,
    fontWeight: "600",
  },
  jobCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  jobCardCompact: {
    padding: 10,
  },
  jobTime: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
    marginBottom: 4,
  },
  jobTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  jobStatus: {
    marginTop: 4,
    fontSize: 12,
    color: "#6B7280",
    textTransform: "capitalize",
  },
  jobAddress: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 17,
    color: "#374151",
  },
  monthCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  monthWeekdayRow: {
    flexDirection: "row",
    backgroundColor: "#111827",
  },
  monthWeekdayCell: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  monthWeekdayText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  monthGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  monthCell: {
    width: "14.2857%",
    minHeight: 110,
    padding: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
  },
  monthCellMuted: {
    backgroundColor: "#F9FAFB",
  },
  monthDateText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  monthDateTextMuted: {
    color: "#9CA3AF",
  },
  monthCountText: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
  },
  monthLaneText: {
    marginTop: 3,
    fontSize: 11,
    color: "#374151",
  },
  monthMoreText: {
    marginTop: 3,
    fontSize: 11,
    color: "#6B7280",
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
    color: "#6B7280",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  summaryLeft: {
    flex: 1,
    paddingRight: 12,
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  summaryLabelLink: {
    color: "#1D4ED8",
    fontSize: 14,
    fontWeight: "700",
  },
  summarySubLabel: {
    marginTop: 2,
    fontSize: 12,
    color: "#6B7280",
  },
  summaryValue: {
    fontSize: 14,
    color: "#374151",
  },
  emptyCrewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  emptyCrewHint: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
  },
});