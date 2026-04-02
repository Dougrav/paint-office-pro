import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCurrentCompanyId } from "@/lib/customers";

const EMPLOYEES_KEY = "@app_employees";
const DEFAULT_COMPANY_ID = "default-company";

export type EmployeeStatus = "active" | "inactive";
export type EmployeeRole =
  | "employee"
  | "crew-lead"
  | "estimator"
  | "office"
  | "owner";

export type Employee = {
  id: string;
  company_id: string;
  name: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  role?: EmployeeRole | string;
  title?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  status?: EmployeeStatus | string;
  notes?: string;
  created_at: string;
  updated_at: string;
};

function normalizeText(value?: string | null): string {
  return String(value || "").trim();
}

async function getCurrentCompanyOrDefault(): Promise<string> {
  try {
    const companyId = await getCurrentCompanyId();
    return normalizeText(companyId) || DEFAULT_COMPANY_ID;
  } catch {
    return DEFAULT_COMPANY_ID;
  }
}

function normalizeEmployee(
  input: Partial<Employee>,
  companyId: string,
  fallback?: Employee
): Employee {
  const now = new Date().toISOString();

  const firstName = normalizeText(input.firstName ?? fallback?.firstName ?? "");
  const lastName = normalizeText(input.lastName ?? fallback?.lastName ?? "");
  const explicitFullName = normalizeText(
    input.fullName ?? fallback?.fullName ?? ""
  );
  const explicitName = normalizeText(input.name ?? fallback?.name ?? "");

  const derivedFullName =
    explicitFullName || `${firstName} ${lastName}`.trim() || explicitName;
  const derivedName = explicitName || derivedFullName || "Unnamed Employee";

  const role =
    normalizeText(String(input.role ?? fallback?.role ?? "employee")) ||
    "employee";

  const status =
    normalizeText(String(input.status ?? fallback?.status ?? "active")) ||
    "active";

  return {
    id:
      normalizeText(input.id ?? fallback?.id) ||
      `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    company_id:
      normalizeText(input.company_id ?? fallback?.company_id) || companyId,
    name: derivedName,
    fullName: derivedFullName || undefined,
    firstName: firstName || undefined,
    lastName: lastName || undefined,
    role,
    title: normalizeText(input.title ?? fallback?.title) || undefined,
    phone: normalizeText(input.phone ?? fallback?.phone) || undefined,
    mobile: normalizeText(input.mobile ?? fallback?.mobile) || undefined,
    email: normalizeText(input.email ?? fallback?.email) || undefined,
    status,
    notes: normalizeText(input.notes ?? fallback?.notes) || undefined,
    created_at: normalizeText(input.created_at ?? fallback?.created_at) || now,
    updated_at: now,
  };
}

async function getStorageEmployeesRaw(): Promise<Employee[]> {
  try {
    const raw = await AsyncStorage.getItem(EMPLOYEES_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item) => item && typeof item === "object");
  } catch {
    return [];
  }
}

async function mergeCompanyEmployeesIntoStorage(
  employees: Employee[]
): Promise<Employee[]> {
  const companyId = await getCurrentCompanyOrDefault();
  const existing = await getStorageEmployeesRaw();

  const otherCompanies = existing.filter(
    (item) => normalizeText(item.company_id) !== companyId
  );

  const normalizedCurrentCompanyEmployees = employees.map((item) =>
    normalizeEmployee(item, companyId, item)
  );

  return [...otherCompanies, ...normalizedCurrentCompanyEmployees];
}

export async function loadEmployees(): Promise<Employee[]> {
  try {
    const companyId = await getCurrentCompanyOrDefault();
    const allEmployees = await getStorageEmployeesRaw();

    return allEmployees
      .filter((item) => normalizeText(item.company_id) === companyId)
      .map((item) => normalizeEmployee(item, companyId, item))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export async function saveEmployees(employees: Employee[]): Promise<void> {
  try {
    const merged = await mergeCompanyEmployeesIntoStorage(employees);
    await AsyncStorage.setItem(EMPLOYEES_KEY, JSON.stringify(merged));
  } catch {
    // defensive
  }
}

export async function getEmployeeById(id: string): Promise<Employee | null> {
  try {
    const targetId = normalizeText(id);
    if (!targetId) return null;

    const employees = await loadEmployees();
    return employees.find((item) => normalizeText(item.id) === targetId) || null;
  } catch {
    return null;
  }
}

export async function createEmployee(input: Partial<Employee>): Promise<Employee> {
  const companyId = await getCurrentCompanyOrDefault();
  const employees = await loadEmployees();

  const created = normalizeEmployee(
    {
      ...input,
      role: input.role ?? "employee",
      status: input.status ?? "active",
    },
    companyId
  );

  await saveEmployees([...employees, created]);
  return created;
}

export async function updateEmployee(
  id: string,
  updates: Partial<Employee>
): Promise<Employee | null> {
  try {
    const targetId = normalizeText(id);
    if (!targetId) return null;

    const companyId = await getCurrentCompanyOrDefault();
    const employees = await loadEmployees();
    const index = employees.findIndex(
      (item) => normalizeText(item.id) === targetId
    );

    if (index === -1) return null;

    const updated = normalizeEmployee(
      {
        ...employees[index],
        ...updates,
        id: employees[index].id,
        company_id: employees[index].company_id,
        created_at: employees[index].created_at,
      },
      companyId,
      employees[index]
    );

    const next = [...employees];
    next[index] = updated;

    await saveEmployees(next);
    return updated;
  } catch {
    return null;
  }
}

export async function deleteEmployee(id: string): Promise<boolean> {
  try {
    const targetId = normalizeText(id);
    if (!targetId) return false;

    const employees = await loadEmployees();
    const next = employees.filter((item) => normalizeText(item.id) !== targetId);

    if (next.length === employees.length) return false;

    await saveEmployees(next);
    return true;
  } catch {
    return false;
  }
}

export async function seedDemoEmployees(): Promise<Employee[]> {
  return await loadEmployees();
}