import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCurrentCompanyId } from "./customers";

const ESTIMATES_KEY = "@app_estimates";

export type LineItem = {
  id: string;
  description: string;
  quantity: number;
  price: number;
  total: number;
};

export type EstimateType = "package" | "custom";
export type PackageType = "package1" | "package2" | "package3";

export type EstimateRoom = {
  id: string;
  name: string;
  length: string;
  width: string;
  height: string;

  // Door types
  swingDoors?: string;
  bifoldDoors?: string;
  pocketDoors?: string;

  // Windows
  windows?: string;

  // Include toggles for package 3 / options package
  includeDoors?: boolean;
  includeWindows?: boolean;

  includeBaseboards?: boolean;
  includeCrownMolding?: boolean;
  includeWindowCasings?: boolean;
  includeDoorCasings?: boolean;

  // Legacy support
  doors?: string;
};

export type PackageTotals = {
  package1: string;
  package2: string;
  package3: string;
};

export type Estimate = {
  id: string;
  company_id: string;
  customer_id: string;
  amount: string;
  status: "draft" | "sent" | "accepted" | "rejected";
  date: string;
  created_at: string;
  updated_at: string;
  lineItems?: LineItem[];

  estimate_type?: EstimateType;
  rooms?: EstimateRoom[];
  selected_package?: PackageType;
  package_totals?: PackageTotals;
};

const generateId = (): string => {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 9);
  return `${timestamp}-${randomStr}`;
};

const formatCurrency = (value: number): string => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return `$${safeValue.toFixed(2)}`;
};

const parseCurrencyString = (value: string | undefined | null): number => {
  if (!value) return 0;
  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeLineItems = (lineItems?: LineItem[]): LineItem[] => {
  if (!Array.isArray(lineItems)) return [];

  return lineItems.map((item) => {
    const quantity = Number(item?.quantity) || 0;
    const price = Number(item?.price) || 0;

    return {
      id: item?.id || generateId(),
      description: item?.description || "",
      quantity,
      price,
      total: quantity * price,
    };
  });
};

const normalizeRooms = (rooms?: EstimateRoom[]): EstimateRoom[] => {
  if (!Array.isArray(rooms)) return [];

  return rooms.map((room) => ({
    id: room?.id || generateId(),
    name: room?.name || "",
    length: String(room?.length ?? ""),
    width: String(room?.width ?? ""),
    height: String(room?.height ?? ""),

    // Backward compatibility: convert old single "doors" field into swingDoors
    swingDoors: String(room?.swingDoors ?? room?.doors ?? "0"),
    bifoldDoors: String(room?.bifoldDoors ?? "0"),
    pocketDoors: String(room?.pocketDoors ?? "0"),

    windows: String(room?.windows ?? "0"),

    includeDoors: room?.includeDoors ?? true,
    includeWindows: room?.includeWindows ?? true,

    includeBaseboards: room?.includeBaseboards ?? true,
    includeCrownMolding: room?.includeCrownMolding ?? false,
    includeWindowCasings: room?.includeWindowCasings ?? true,
    includeDoorCasings: room?.includeDoorCasings ?? true,

    // Keep legacy field available so older screens do not hard crash
    doors: String(room?.doors ?? room?.swingDoors ?? "0"),
  }));
};

const normalizePackageTotals = (
  packageTotals?: PackageTotals
): PackageTotals | undefined => {
  if (!packageTotals) return undefined;

  return {
    package1: formatCurrency(parseCurrencyString(packageTotals.package1)),
    package2: formatCurrency(parseCurrencyString(packageTotals.package2)),
    package3: formatCurrency(parseCurrencyString(packageTotals.package3)),
  };
};

const normalizeEstimateType = (
  estimateType?: EstimateType
): EstimateType | undefined => {
  if (estimateType === "package" || estimateType === "custom") {
    return estimateType;
  }
  return undefined;
};

const normalizeSelectedPackage = (
  selectedPackage?: PackageType
): PackageType | undefined => {
  if (
    selectedPackage === "package1" ||
    selectedPackage === "package2" ||
    selectedPackage === "package3"
  ) {
    return selectedPackage;
  }
  return undefined;
};

export const getEstimateTotal = (estimate: Estimate): string => {
  if (Array.isArray(estimate.lineItems) && estimate.lineItems.length > 0) {
    const total = estimate.lineItems.reduce((sum, item) => {
      const quantity = Number(item?.quantity) || 0;
      const price = Number(item?.price) || 0;
      return sum + quantity * price;
    }, 0);

    return formatCurrency(total);
  }

  if (estimate.estimate_type === "package" && estimate.package_totals) {
    const selectedPackage = estimate.selected_package || "package1";
    const selectedAmount = estimate.package_totals[selectedPackage];
    return formatCurrency(parseCurrencyString(selectedAmount));
  }

  return formatCurrency(parseCurrencyString(estimate.amount));
};

export const loadEstimates = async (): Promise<Estimate[]> => {
  try {
    const companyId = await getCurrentCompanyId();
    const data = await AsyncStorage.getItem(ESTIMATES_KEY);

    if (!data) return [];

    const allEstimates: Estimate[] = JSON.parse(data);

    return allEstimates
      .filter((e) => e.company_id === companyId)
      .map((estimate) => ({
        ...estimate,
        lineItems: normalizeLineItems(estimate.lineItems),
        estimate_type: normalizeEstimateType(estimate.estimate_type),
        rooms: normalizeRooms(estimate.rooms),
        selected_package: normalizeSelectedPackage(estimate.selected_package),
        package_totals: normalizePackageTotals(estimate.package_totals),
      }));
  } catch (error) {
    console.error("Error loading estimates:", error);
    return [];
  }
};

export const saveEstimate = async (
  estimateData: Omit<
    Estimate,
    "id" | "company_id" | "created_at" | "updated_at"
  >
): Promise<Estimate> => {
  try {
    const companyId = await getCurrentCompanyId();
    const data = await AsyncStorage.getItem(ESTIMATES_KEY);
    const allEstimates: Estimate[] = data ? JSON.parse(data) : [];

    const now = new Date().toISOString();
    const normalizedLineItems = normalizeLineItems(estimateData.lineItems);
    const normalizedRooms = normalizeRooms(estimateData.rooms);
    const normalizedEstimateType = normalizeEstimateType(
      estimateData.estimate_type
    );
    const normalizedSelectedPackage = normalizeSelectedPackage(
      estimateData.selected_package
    );
    const normalizedPackageTotals = normalizePackageTotals(
      estimateData.package_totals
    );

    const computedAmount =
      normalizedLineItems.length > 0
        ? getEstimateTotal({
            id: "",
            company_id: companyId,
            customer_id: estimateData.customer_id,
            amount: estimateData.amount,
            status: estimateData.status,
            date: estimateData.date,
            created_at: now,
            updated_at: now,
            lineItems: normalizedLineItems,
            estimate_type: normalizedEstimateType,
            rooms: normalizedRooms,
            selected_package: normalizedSelectedPackage,
            package_totals: normalizedPackageTotals,
          })
        : normalizedEstimateType === "package" && normalizedPackageTotals
        ? formatCurrency(
            parseCurrencyString(
              normalizedPackageTotals[normalizedSelectedPackage || "package1"]
            )
          )
        : formatCurrency(parseCurrencyString(estimateData.amount));

    const newEstimate: Estimate = {
      id: generateId(),
      company_id: companyId,
      customer_id: estimateData.customer_id,
      amount: computedAmount,
      status: estimateData.status,
      date: estimateData.date,
      lineItems: normalizedLineItems,
      estimate_type: normalizedEstimateType,
      rooms: normalizedRooms,
      selected_package: normalizedSelectedPackage,
      package_totals: normalizedPackageTotals,
      created_at: now,
      updated_at: now,
    };

    allEstimates.push(newEstimate);
    await AsyncStorage.setItem(ESTIMATES_KEY, JSON.stringify(allEstimates));

    return newEstimate;
  } catch (error) {
    console.error("Error saving estimate:", error);
    throw error;
  }
};

export const updateEstimate = async (
  id: string,
  estimateData: Partial<Omit<Estimate, "id" | "company_id" | "created_at">>
): Promise<Estimate | null> => {
  try {
    const companyId = await getCurrentCompanyId();
    const data = await AsyncStorage.getItem(ESTIMATES_KEY);
    if (!data) return null;

    const allEstimates: Estimate[] = JSON.parse(data);
    const index = allEstimates.findIndex(
      (e) => e.id === id && e.company_id === companyId
    );

    if (index === -1) return null;

    const existingEstimate = allEstimates[index];

    const normalizedLineItems =
      estimateData.lineItems !== undefined
        ? normalizeLineItems(estimateData.lineItems)
        : normalizeLineItems(existingEstimate.lineItems);

    const normalizedRooms =
      estimateData.rooms !== undefined
        ? normalizeRooms(estimateData.rooms)
        : normalizeRooms(existingEstimate.rooms);

    const normalizedEstimateType =
      estimateData.estimate_type !== undefined
        ? normalizeEstimateType(estimateData.estimate_type)
        : normalizeEstimateType(existingEstimate.estimate_type);

    const normalizedSelectedPackage =
      estimateData.selected_package !== undefined
        ? normalizeSelectedPackage(estimateData.selected_package)
        : normalizeSelectedPackage(existingEstimate.selected_package);

    const normalizedPackageTotals =
      estimateData.package_totals !== undefined
        ? normalizePackageTotals(estimateData.package_totals)
        : normalizePackageTotals(existingEstimate.package_totals);

    const computedAmount =
      normalizedLineItems.length > 0
        ? formatCurrency(
            normalizedLineItems.reduce(
              (sum, item) =>
                sum +
                (Number(item.quantity) || 0) * (Number(item.price) || 0),
              0
            )
          )
        : normalizedEstimateType === "package" && normalizedPackageTotals
        ? formatCurrency(
            parseCurrencyString(
              normalizedPackageTotals[normalizedSelectedPackage || "package1"]
            )
          )
        : estimateData.amount !== undefined
        ? formatCurrency(parseCurrencyString(estimateData.amount))
        : formatCurrency(parseCurrencyString(existingEstimate.amount));

    const updatedEstimate: Estimate = {
      ...existingEstimate,
      ...estimateData,
      lineItems: normalizedLineItems,
      estimate_type: normalizedEstimateType,
      rooms: normalizedRooms,
      selected_package: normalizedSelectedPackage,
      package_totals: normalizedPackageTotals,
      amount: computedAmount,
      updated_at: new Date().toISOString(),
    };

    allEstimates[index] = updatedEstimate;
    await AsyncStorage.setItem(ESTIMATES_KEY, JSON.stringify(allEstimates));

    return updatedEstimate;
  } catch (error) {
    console.error("Error updating estimate:", error);
    throw error;
  }
};

export const deleteEstimate = async (id: string): Promise<boolean> => {
  try {
    const companyId = await getCurrentCompanyId();
    const data = await AsyncStorage.getItem(ESTIMATES_KEY);
    if (!data) return false;

    const allEstimates: Estimate[] = JSON.parse(data);

    // First try strict company-safe delete
    let filteredEstimates = allEstimates.filter(
      (e) => !(e.id === id && e.company_id === companyId)
    );

    // Fallback for older/bad data where company context may not line up
    if (filteredEstimates.length === allEstimates.length) {
      filteredEstimates = allEstimates.filter((e) => e.id !== id);
    }

    if (filteredEstimates.length === allEstimates.length) {
      return false;
    }

    await AsyncStorage.setItem(
      ESTIMATES_KEY,
      JSON.stringify(filteredEstimates)
    );

    return true;
  } catch (error) {
    console.error("Error deleting estimate:", error);
    return false;
  }
};

export const getEstimateById = async (id: string): Promise<Estimate | null> => {
  try {
    const companyId = await getCurrentCompanyId();
    const estimates = await loadEstimates();

    return (
      estimates.find((e) => e.id === id && e.company_id === companyId) || null
    );
  } catch (error) {
    console.error("Error getting estimate by ID:", error);
    return null;
  }
};