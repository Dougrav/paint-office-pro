import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCurrentCompanyId } from "@/lib/customers";

const SUBCONTRACTORS_KEY = "@app_subcontractors";
const DEFAULT_COMPANY_ID = "default-company";

export type SubcontractorStatus = "active" | "inactive";

export type Subcontractor = {
  id: string;
  company_id: string;
  name: string;
  fullName?: string;
  companyName?: string;
  company?: string;
  tradeType?: string;
  trade?: string;
  serviceType?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  status?: SubcontractorStatus | string;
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

function normalizeSubcontractor(
  input: Partial<Subcontractor>,
  companyId: string,
  fallback?: Subcontractor
): Subcontractor {
  const now = new Date().toISOString();

  const explicitFullName = normalizeText(
    input.fullName ?? fallback?.fullName ?? ""
  );
  const explicitName = normalizeText(input.name ?? fallback?.name ?? "");
  const companyName = normalizeText(
    input.companyName ?? fallback?.companyName ?? ""
  );
  const company = normalizeText(input.company ?? fallback?.company ?? "");
  const tradeType = normalizeText(
    input.tradeType ?? fallback?.tradeType ?? ""
  );
  const trade = normalizeText(input.trade ?? fallback?.trade ?? "");
  const serviceType = normalizeText(
    input.serviceType ?? fallback?.serviceType ?? ""
  );

  const displayName =
    explicitName ||
    explicitFullName ||
    companyName ||
    company ||
    "Unnamed Subcontractor";

  const status =
    normalizeText(String(input.status ?? fallback?.status ?? "active")) ||
    "active";

  return {
    id:
      normalizeText(input.id ?? fallback?.id) ||
      `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    company_id:
      normalizeText(input.company_id ?? fallback?.company_id) || companyId,
    name: displayName,
    fullName: explicitFullName || undefined,
    companyName: companyName || undefined,
    company: company || undefined,
    tradeType: tradeType || undefined,
    trade: trade || undefined,
    serviceType: serviceType || undefined,
    phone: normalizeText(input.phone ?? fallback?.phone) || undefined,
    mobile: normalizeText(input.mobile ?? fallback?.mobile) || undefined,
    email: normalizeText(input.email ?? fallback?.email) || undefined,
    status,
    notes: normalizeText(input.notes ?? fallback?.notes) || undefined,
    created_at: normalizeText(input.created_at ?? fallback?.created_at) || now,
    updated_at: now,
  };
}

async function getStorageSubcontractorsRaw(): Promise<Subcontractor[]> {
  try {
    const raw = await AsyncStorage.getItem(SUBCONTRACTORS_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item) => item && typeof item === "object");
  } catch {
    return [];
  }
}

async function mergeCompanySubcontractorsIntoStorage(
  subcontractors: Subcontractor[]
): Promise<Subcontractor[]> {
  const companyId = await getCurrentCompanyOrDefault();
  const existing = await getStorageSubcontractorsRaw();

  const otherCompanies = existing.filter(
    (item) => normalizeText(item.company_id) !== companyId
  );

  const normalizedCurrentCompanySubcontractors = subcontractors.map((item) =>
    normalizeSubcontractor(item, companyId, item)
  );

  return [...otherCompanies, ...normalizedCurrentCompanySubcontractors];
}

export async function loadSubcontractors(): Promise<Subcontractor[]> {
  try {
    const companyId = await getCurrentCompanyOrDefault();
    const allSubcontractors = await getStorageSubcontractorsRaw();

    return allSubcontractors
      .filter((item) => normalizeText(item.company_id) === companyId)
      .map((item) => normalizeSubcontractor(item, companyId, item))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export async function saveSubcontractors(
  subcontractors: Subcontractor[]
): Promise<void> {
  try {
    const merged = await mergeCompanySubcontractorsIntoStorage(subcontractors);
    await AsyncStorage.setItem(SUBCONTRACTORS_KEY, JSON.stringify(merged));
  } catch {
    // defensive
  }
}

export async function getSubcontractorById(
  id: string
): Promise<Subcontractor | null> {
  try {
    const targetId = normalizeText(id);
    if (!targetId) return null;

    const subcontractors = await loadSubcontractors();
    return (
      subcontractors.find((item) => normalizeText(item.id) === targetId) || null
    );
  } catch {
    return null;
  }
}

export async function createSubcontractor(
  input: Partial<Subcontractor>
): Promise<Subcontractor> {
  const companyId = await getCurrentCompanyOrDefault();
  const subcontractors = await loadSubcontractors();

  const created = normalizeSubcontractor(
    {
      ...input,
      status: input.status ?? "active",
    },
    companyId
  );

  await saveSubcontractors([...subcontractors, created]);
  return created;
}

export async function updateSubcontractor(
  id: string,
  updates: Partial<Subcontractor>
): Promise<Subcontractor | null> {
  try {
    const targetId = normalizeText(id);
    if (!targetId) return null;

    const companyId = await getCurrentCompanyOrDefault();
    const subcontractors = await loadSubcontractors();
    const index = subcontractors.findIndex(
      (item) => normalizeText(item.id) === targetId
    );

    if (index === -1) return null;

    const updated = normalizeSubcontractor(
      {
        ...subcontractors[index],
        ...updates,
        id: subcontractors[index].id,
        company_id: subcontractors[index].company_id,
        created_at: subcontractors[index].created_at,
      },
      companyId,
      subcontractors[index]
    );

    const next = [...subcontractors];
    next[index] = updated;

    await saveSubcontractors(next);
    return updated;
  } catch {
    return null;
  }
}

export async function deleteSubcontractor(id: string): Promise<boolean> {
  try {
    const targetId = normalizeText(id);
    if (!targetId) return false;

    const subcontractors = await loadSubcontractors();
    const next = subcontractors.filter(
      (item) => normalizeText(item.id) !== targetId
    );

    if (next.length === subcontractors.length) return false;

    await saveSubcontractors(next);
    return true;
  } catch {
    return false;
  }
}

export async function seedDemoSubcontractors(): Promise<Subcontractor[]> {
  return await loadSubcontractors();
}