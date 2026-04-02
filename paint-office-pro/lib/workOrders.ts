import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCurrentCompanyId, loadCustomers, type Customer } from "@/lib/customers";
import { getEstimateTotal, type Estimate } from "@/lib/estimates";

const WORK_ORDERS_KEY = "@app_work_orders";
const POSSIBLE_CHANGE_ORDER_KEYS = [
  "@app_change_orders",
  "@app_changeorders",
  "@change_orders",
  "@changeorders",
];

export type WorkOrderStatus =
  | "pending"
  | "scheduled"
  | "in-progress"
  | "completed"
  | "declined";

export interface WorkOrder {
  id: string;
  company_id: string;
  estimate_id?: string;
  customer_id?: string;

  workOrderNumber: string;
  customerName: string;
  status: WorkOrderStatus;

  /**
   * Legacy display field kept for backward compatibility.
   * Example:
   * "March 30, 2026, 9:00 AM"
   * or "Not scheduled"
   */
  scheduledDate: string;

  /**
   * New normalized scheduling fields.
   * Example:
   * scheduledDateISO: "2026-03-30"
   * scheduledTime: "09:00"
   */
  scheduledDateISO?: string;
  scheduledTime?: string;

  // legacy fallback
  assignedTo?: string;

  // new real assignment fields
  assignedToId?: string;
  assignedToName?: string;
  assignedToRole?: "office" | "employee" | "subcontractor";

  description: string;
  notes?: string;

  location?: string;
  phone?: string;
  email?: string;
  estimatedHours?: string;

  selectedPackage?: string;
  total?: string;
  created_at: string;
  updated_at: string;
}

export type WorkOrderFinancials = {
  baseTotal: number;
  approvedChangeOrderTotal: number;
  revisedTotal: number;
};

type WorkOrderScreenRow = {
  id: string;
  title: string;
  status: string;
  date: string;
  time: string;
  address: string;
  client: string;
};

type ChangeOrderLike = {
  id?: string;
  company_id?: string;
  work_order_id?: string;
  workOrderId?: string;
  workorder_id?: string;
  workorderId?: string;
  status?: string;
  approved?: boolean;
  total?: number | string;
  amount?: number | string;
  created_at?: string;
  updated_at?: string;
};

const generateId = (): string => {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 9);
  return `${timestamp}-${randomStr}`;
};

const generateWorkOrderNumber = (count: number): string => {
  const year = new Date().getFullYear();
  const sequence = String(count + 1).padStart(3, "0");
  return `WO-${year}-${sequence}`;
};

const normalizeText = (value: any): string =>
  String(value || "").trim().toLowerCase();

const safeMoneyNumber = (value: unknown): number => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.-]/g, "");
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
};

const roundMoney = (value: number): number => {
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

const normalizeStatus = (status: any): WorkOrderStatus => {
  const value = normalizeText(status);

  if (value === "scheduled") return "scheduled";
  if (
    value === "in-progress" ||
    value === "in progress" ||
    value === "in_progress"
  ) {
    return "in-progress";
  }
  if (value === "completed" || value === "complete") return "completed";
  if (value === "declined") return "declined";

  return "pending";
};

const getLegacyAssignedTo = (order: any): string => {
  if (order?.assignedToName) return String(order.assignedToName);
  if (order?.assignedTo) return String(order.assignedTo);
  return "Unassigned";
};

const pad2 = (value: number): string => String(value).padStart(2, "0");

const isISODate = (value: string): boolean => {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || "").trim());
};

const isTime24 = (value: string): boolean => {
  return /^\d{2}:\d{2}$/.test(String(value || "").trim());
};

const toISODate = (value: any): string => {
  const text = String(value || "").trim();
  if (!text) return "";
  if (isISODate(text)) return text;

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return "";

  return `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(
    parsed.getDate()
  )}`;
};

const to24HourTime = (value: any): string => {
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
};

const formatDisplayDateFromISO = (isoDate: string): string => {
  if (!isoDate) return "";
  if (!isISODate(isoDate)) return isoDate;

  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;

  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const formatDisplayTimeFrom24 = (time24: string): string => {
  if (!time24 || !isTime24(time24)) return "";

  const [hourText, minuteText] = time24.split(":");
  let hour = Number(hourText);
  const minute = Number(minuteText);

  const meridiem = hour >= 12 ? "PM" : "AM";
  hour = hour % 12;
  if (hour === 0) hour = 12;

  return `${hour}:${pad2(minute)} ${meridiem}`;
};

const buildLegacyScheduledDate = (
  scheduledDateISO?: string,
  scheduledTime?: string
): string => {
  const datePart = formatDisplayDateFromISO(String(scheduledDateISO || "").trim());
  const timePart = formatDisplayTimeFrom24(String(scheduledTime || "").trim());

  if (!datePart) return "Not scheduled";
  if (!timePart) return datePart;

  return `${datePart}, ${timePart}`;
};

const parseLegacyScheduledDate = (
  legacyValue: string
): { scheduledDateISO: string; scheduledTime: string } => {
  const text = String(legacyValue || "").trim();

  if (!text || text === "Not scheduled") {
    return { scheduledDateISO: "", scheduledTime: "" };
  }

  const full = new Date(text);
  if (!Number.isNaN(full.getTime())) {
    const scheduledDateISO = `${full.getFullYear()}-${pad2(
      full.getMonth() + 1
    )}-${pad2(full.getDate())}`;
    const scheduledTime = `${pad2(full.getHours())}:${pad2(full.getMinutes())}`;
    return { scheduledDateISO, scheduledTime };
  }

  // Date only fallback
  const dateOnly = new Date(`${text} 12:00 PM`);
  if (!Number.isNaN(dateOnly.getTime())) {
    const scheduledDateISO = `${dateOnly.getFullYear()}-${pad2(
      dateOnly.getMonth() + 1
    )}-${pad2(dateOnly.getDate())}`;
    return { scheduledDateISO, scheduledTime: "" };
  }

  return { scheduledDateISO: "", scheduledTime: "" };
};

const normalizeScheduleFields = (order: any) => {
  const explicitISO = toISODate(
    order?.scheduledDateISO ||
      order?.scheduled_date_iso ||
      order?.date ||
      order?.serviceDateISO
  );

  const explicitTime = to24HourTime(
    order?.scheduledTime ||
      order?.scheduled_time ||
      order?.time ||
      order?.serviceTime
  );

  if (explicitISO || explicitTime) {
    return {
      scheduledDateISO: explicitISO,
      scheduledTime: explicitTime,
      scheduledDate: buildLegacyScheduledDate(explicitISO, explicitTime),
    };
  }

  const parsedLegacy = parseLegacyScheduledDate(String(order?.scheduledDate || ""));
  return {
    scheduledDateISO: parsedLegacy.scheduledDateISO,
    scheduledTime: parsedLegacy.scheduledTime,
    scheduledDate: buildLegacyScheduledDate(
      parsedLegacy.scheduledDateISO,
      parsedLegacy.scheduledTime
    ),
  };
};

const normalizeWorkOrder = (order: any): WorkOrder => {
  const schedule = normalizeScheduleFields(order);

  return {
    id: String(order?.id || generateId()),
    company_id: String(order?.company_id || ""),
    estimate_id: order?.estimate_id ? String(order.estimate_id) : undefined,
    customer_id: order?.customer_id ? String(order.customer_id) : undefined,

    workOrderNumber: String(order?.workOrderNumber || ""),
    customerName: String(order?.customerName || "Unknown Customer"),
    status: normalizeStatus(order?.status),

    scheduledDate: schedule.scheduledDate,
    scheduledDateISO: schedule.scheduledDateISO || undefined,
    scheduledTime: schedule.scheduledTime || undefined,

    assignedTo: getLegacyAssignedTo(order),
    assignedToId: order?.assignedToId ? String(order.assignedToId) : "",
    assignedToName: order?.assignedToName
      ? String(order.assignedToName)
      : getLegacyAssignedTo(order),
    assignedToRole:
      order?.assignedToRole === "office" ||
      order?.assignedToRole === "employee" ||
      order?.assignedToRole === "subcontractor"
        ? order.assignedToRole
        : undefined,

    description: String(order?.description || ""),
    notes: order?.notes ? String(order.notes) : "",

    location: order?.location ? String(order.location) : "",
    phone: order?.phone ? String(order.phone) : "",
    email: order?.email ? String(order.email) : "",
    estimatedHours: order?.estimatedHours ? String(order.estimatedHours) : "",

    selectedPackage: order?.selectedPackage
      ? String(order.selectedPackage)
      : undefined,
    total:
      order?.total !== undefined && order?.total !== null
        ? String(order.total)
        : undefined,

    created_at: String(order?.created_at || new Date().toISOString()),
    updated_at: String(order?.updated_at || new Date().toISOString()),
  };
};

const loadAllWorkOrdersRaw = async (): Promise<WorkOrder[]> => {
  try {
    const raw = await AsyncStorage.getItem(WORK_ORDERS_KEY);

    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.map(normalizeWorkOrder);
  } catch (error) {
    console.error("Error loading raw work orders:", error);
    return [];
  }
};

const saveAllWorkOrdersRaw = async (orders: WorkOrder[]): Promise<void> => {
  await AsyncStorage.setItem(WORK_ORDERS_KEY, JSON.stringify(orders));
};

const sortWorkOrdersNewestFirst = (orders: WorkOrder[]): WorkOrder[] => {
  return [...orders].sort((a, b) => {
    const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
    const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
    return bTime - aTime;
  });
};

const getStoredDemoViewer = async (): Promise<string> => {
  try {
    const raw = await AsyncStorage.getItem("@demo_user");
    if (!raw) return "";

    const parsed = JSON.parse(raw);

    const candidates = [
      parsed?.fullName,
      parsed?.name,
      parsed?.displayName,
      parsed?.user?.fullName,
      parsed?.user?.name,
      parsed?.email,
    ];

    return String(candidates.find(Boolean) || "").trim();
  } catch (error) {
    console.error("Error reading demo viewer:", error);
    return "";
  }
};

const isPrivilegedViewer = (viewerName: string, viewerRole: string): boolean => {
  const name = normalizeText(viewerName);
  const role = normalizeText(viewerRole);

  return (
    name === "demo office" ||
    role === "owner" ||
    role === "admin" ||
    role === "office"
  );
};

const canViewerSeeWorkOrder = (
  workOrder: WorkOrder,
  viewerName: string,
  viewerRole: string
): boolean => {
  if (isPrivilegedViewer(viewerName, viewerRole)) {
    return true;
  }

  const name = normalizeText(viewerName);
  const role = normalizeText(viewerRole);

  const assigneeId = normalizeText(workOrder.assignedToId);
  const assigneeName = normalizeText(workOrder.assignedToName || workOrder.assignedTo);

  if (!assigneeId && (!assigneeName || assigneeName === "unassigned")) {
    return false;
  }

  if (name && assigneeName === name) {
    return true;
  }

  if (role === "employee" && assigneeName === "demo employee") {
    return true;
  }

  if (role === "subcontractor" && assigneeName === "demo subcontractor") {
    return true;
  }

  return false;
};

const getChangeOrderWorkOrderId = (item: ChangeOrderLike): string => {
  return String(
    item?.work_order_id ??
      item?.workOrderId ??
      item?.workorder_id ??
      item?.workorderId ??
      ""
  );
};

const loadAllChangeOrdersRaw = async (): Promise<ChangeOrderLike[]> => {
  for (const key of POSSIBLE_CHANGE_ORDER_KEYS) {
    try {
      const raw = await AsyncStorage.getItem(key);
      if (!raw) continue;

      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // try next key
    }
  }

  return [];
};

export const loadChangeOrdersByWorkOrder = async (
  workOrderId: string
): Promise<ChangeOrderLike[]> => {
  try {
    const companyId = await getCurrentCompanyId();
    const all = await loadAllChangeOrdersRaw();

    return all
      .filter((item) => {
        const sameWorkOrder = getChangeOrderWorkOrderId(item) === workOrderId;
        if (!sameWorkOrder) return false;

        if (!companyId) return true;
        if (!item?.company_id) return true;

        return String(item.company_id) === companyId;
      })
      .sort((a, b) => {
        const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
        const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
        return bTime - aTime;
      });
  } catch (error) {
    console.error("Error loading change orders by work order:", error);
    return [];
  }
};

export const getApprovedChangeOrderTotalForWorkOrder = async (
  workOrderId: string
): Promise<number> => {
  try {
    const items = await loadChangeOrdersByWorkOrder(workOrderId);

    const total = items.reduce((sum, item) => {
      const status = normalizeText(item?.status);
      const approved =
        item?.approved === true ||
        status === "approved" ||
        status === "accepted";

      if (!approved) return sum;

      return sum + safeMoneyNumber(item?.total ?? item?.amount ?? 0);
    }, 0);

    return roundMoney(total);
  } catch (error) {
    console.error("Error getting approved change order total:", error);
    return 0;
  }
};

export const getWorkOrderFinancials = async (
  workOrder: WorkOrder
): Promise<WorkOrderFinancials> => {
  const baseTotal = roundMoney(safeMoneyNumber(workOrder.total));
  const approvedChangeOrderTotal = await getApprovedChangeOrderTotalForWorkOrder(
    workOrder.id
  );
  const revisedTotal = roundMoney(baseTotal + approvedChangeOrderTotal);

  return {
    baseTotal,
    approvedChangeOrderTotal,
    revisedTotal,
  };
};

export const loadWorkOrders = async (): Promise<WorkOrder[]> => {
  try {
    const companyId = await getCurrentCompanyId();
    const allOrders = await loadAllWorkOrdersRaw();

    if (!companyId) {
      return sortWorkOrdersNewestFirst(allOrders);
    }

    const filtered = allOrders.filter((order) => order.company_id === companyId);
    return sortWorkOrdersNewestFirst(filtered);
  } catch (error) {
    console.error("Error loading work orders:", error);
    return [];
  }
};

export const loadVisibleWorkOrdersForCurrentUser = async (
  auth?: {
    user?: { fullName?: string; name?: string; email?: string } | null;
    role?: string | null;
  }
): Promise<WorkOrder[]> => {
  try {
    const allCompanyOrders = await loadWorkOrders();

    const viewerNameFromAuth =
      auth?.user?.fullName ||
      auth?.user?.name ||
      auth?.user?.email ||
      "";

    const viewerRoleFromAuth = auth?.role || "";
    const storedDemoViewer = await getStoredDemoViewer();

    const viewerName = String(viewerNameFromAuth || storedDemoViewer || "").trim();
    const viewerRole = String(viewerRoleFromAuth || "").trim();

    if (isPrivilegedViewer(viewerName, viewerRole)) {
      return allCompanyOrders;
    }

    return allCompanyOrders.filter((order) =>
      canViewerSeeWorkOrder(order, viewerName, viewerRole)
    );
  } catch (error) {
    console.error("Error loading visible work orders:", error);
    return [];
  }
};

export const getVisibleWorkOrderByIdForCurrentUser = async (
  id: string,
  auth?: {
    user?: { fullName?: string; name?: string; email?: string } | null;
    role?: string | null;
  }
): Promise<WorkOrder | null> => {
  try {
    const orders = await loadVisibleWorkOrdersForCurrentUser(auth);
    return orders.find((order) => order.id === id) || null;
  } catch (error) {
    console.error("Error getting visible work order by ID:", error);
    return null;
  }
};

export const getWorkOrderById = async (id: string): Promise<WorkOrder | null> => {
  try {
    const orders = await loadWorkOrders();
    return orders.find((order) => order.id === id) || null;
  } catch (error) {
    console.error("Error getting work order by ID:", error);
    return null;
  }
};

export const getWorkOrderByEstimateId = async (
  estimateId: string
): Promise<WorkOrder | null> => {
  try {
    const orders = await loadWorkOrders();
    return orders.find((order) => order.estimate_id === estimateId) || null;
  } catch (error) {
    console.error("Error getting work order by estimate ID:", error);
    return null;
  }
};

export const saveWorkOrder = async (
  workOrderData: Omit<WorkOrder, "id" | "company_id" | "created_at" | "updated_at">
): Promise<WorkOrder> => {
  try {
    const companyId = await getCurrentCompanyId();
    const allOrders = await loadAllWorkOrdersRaw();

    const now = new Date().toISOString();

    const nextNumber = workOrderData.workOrderNumber?.trim()
      ? workOrderData.workOrderNumber.trim()
      : generateWorkOrderNumber(allOrders.length);

    const newOrder: WorkOrder = normalizeWorkOrder({
      ...workOrderData,
      workOrderNumber: nextNumber,
      id: generateId(),
      company_id: companyId || "demo-company",
      created_at: now,
      updated_at: now,
    });

    allOrders.push(newOrder);
    await saveAllWorkOrdersRaw(allOrders);

    return newOrder;
  } catch (error) {
    console.error("Error saving work order:", error);
    throw error;
  }
};

export const updateWorkOrder = async (
  id: string,
  updates: Partial<Omit<WorkOrder, "id" | "company_id" | "created_at">>
): Promise<WorkOrder | null> => {
  try {
    const companyId = await getCurrentCompanyId();
    const allOrders = await loadAllWorkOrdersRaw();

    const index = allOrders.findIndex((order) => {
      if (order.id !== id) return false;
      if (companyId) return order.company_id === companyId;
      return true;
    });

    if (index === -1) {
      return null;
    }

    const updatedOrder: WorkOrder = normalizeWorkOrder({
      ...allOrders[index],
      ...updates,
      updated_at: new Date().toISOString(),
    });

    allOrders[index] = updatedOrder;
    await saveAllWorkOrdersRaw(allOrders);

    return updatedOrder;
  } catch (error) {
    console.error("Error updating work order:", error);
    return null;
  }
};

export const deleteWorkOrder = async (id: string): Promise<boolean> => {
  try {
    const companyId = await getCurrentCompanyId();
    const allOrders = await loadAllWorkOrdersRaw();

    const filteredOrders = allOrders.filter((order) => {
      if (order.id !== id) return true;
      if (companyId) return order.company_id !== companyId;
      return false;
    });

    const deleted = filteredOrders.length !== allOrders.length;

    if (!deleted) {
      return false;
    }

    await saveAllWorkOrdersRaw(filteredOrders);
    return true;
  } catch (error) {
    console.error("Error deleting work order:", error);
    return false;
  }
};

export const createWorkOrderFromEstimate = async (
  estimate: Estimate
): Promise<WorkOrder> => {
  const existing = await getWorkOrderByEstimateId(estimate.id);
  if (existing) {
    return existing;
  }

  const customers = await loadCustomers();
  const customer: Customer | undefined = customers.find(
    (c: Customer) => c.id === (estimate as any).customer_id
  );

  let packageLabel = "";
  if ((estimate as any).selected_package === "package1") packageLabel = "Basic";
  if ((estimate as any).selected_package === "package2") packageLabel = "Standard";
  if ((estimate as any).selected_package === "package3") packageLabel = "Premium";

  const total = getEstimateTotal(estimate);

  const description =
    (estimate as any).estimate_type === "package"
      ? `Accepted painting proposal${packageLabel ? ` - ${packageLabel} package` : ""}.`
      : "Accepted custom estimate ready for scheduling.";

  const currentOrders = await loadWorkOrders();

  return await saveWorkOrder({
    estimate_id: (estimate as any).id,
    customer_id: (estimate as any).customer_id,
    workOrderNumber: generateWorkOrderNumber(currentOrders.length),
    customerName: customer?.name || "Unknown Customer",
    status: "pending",
    scheduledDate: "Not scheduled",
    scheduledDateISO: "",
    scheduledTime: "",
    assignedTo: "Unassigned",
    assignedToId: "",
    assignedToName: "Unassigned",
    assignedToRole: undefined,
    description,
    notes: `Created automatically from accepted estimate ${(estimate as any).id}.`,
    location: customer?.address || "",
    phone: customer?.phone || "",
    email: customer?.email || "",
    estimatedHours: "",
    selectedPackage: packageLabel || "",
    total: String(total),
  });
};

const formatStatusForScreen = (status: WorkOrderStatus): string => {
  switch (status) {
    case "completed":
      return "Complete";
    case "in-progress":
      return "In Progress";
    case "scheduled":
      return "Scheduled";
    case "declined":
      return "Declined";
    case "pending":
    default:
      return "Pending";
  }
};

const splitScheduledDate = (workOrder: WorkOrder): { date: string; time: string } => {
  const date = workOrder.scheduledDateISO
    ? formatDisplayDateFromISO(workOrder.scheduledDateISO)
    : "";

  const time = workOrder.scheduledTime
    ? formatDisplayTimeFrom24(workOrder.scheduledTime)
    : "";

  if (date || time) {
    return {
      date: date || "Not scheduled",
      time,
    };
  }

  if (!workOrder.scheduledDate || workOrder.scheduledDate === "Not scheduled") {
    return {
      date: "Not scheduled",
      time: "",
    };
  }

  if (workOrder.scheduledDate.includes(", ")) {
    const parts = workOrder.scheduledDate.split(", ");
    if (parts.length >= 2) {
      return {
        date: parts[0],
        time: parts.slice(1).join(", "),
      };
    }
  }

  return {
    date: workOrder.scheduledDate,
    time: "",
  };
};

export const workOrdersToScreenRows = async (
  auth?: {
    user?: { fullName?: string; name?: string; email?: string } | null;
    role?: string | null;
  }
): Promise<WorkOrderScreenRow[]> => {
  const orders = await loadVisibleWorkOrdersForCurrentUser(auth);

  return orders.map((order) => {
    const { date, time } = splitScheduledDate(order);

    return {
      id: order.id,
      title: order.customerName || "Unknown Customer",
      status: formatStatusForScreen(order.status),
      date,
      time,
      address: order.location || "",
      client: order.customerName || "Unknown Customer",
    };
  });
};