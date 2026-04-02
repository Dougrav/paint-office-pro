import AsyncStorage from "@react-native-async-storage/async-storage";

const COMPANIES_KEY = "@paint_office_companies_v2";

export type Company = {
  id: string;
  name: string;

  owner_name?: string;
  owner_email?: string;
  phone?: string;

  is_active: boolean;
  onboarding_completed: boolean;

  created_at: string;
  updated_at: string;
};

function now(): string {
  return new Date().toISOString();
}

function generateId(): string {
  return "cmp_" + Math.random().toString(36).substring(2, 12);
}

async function loadRaw(): Promise<Company[]> {
  try {
    const raw = await AsyncStorage.getItem(COMPANIES_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function saveRaw(data: Company[]): Promise<void> {
  await AsyncStorage.setItem(COMPANIES_KEY, JSON.stringify(data));
}

export async function getAllCompanies(): Promise<Company[]> {
  return await loadRaw();
}

export async function getCompanyById(id: string): Promise<Company | null> {
  const companies = await loadRaw();
  return companies.find((c) => c.id === id) || null;
}

export async function createCompany(input: {
  name: string;
  owner_name?: string;
  owner_email?: string;
  phone?: string;
}): Promise<Company> {
  const companies = await loadRaw();

  const newCompany: Company = {
    id: generateId(),
    name: input.name,
    owner_name: input.owner_name || "",
    owner_email: input.owner_email || "",
    phone: input.phone || "",
    is_active: true,
    onboarding_completed: false,
    created_at: now(),
    updated_at: now(),
  };

  companies.unshift(newCompany);
  await saveRaw(companies);

  return newCompany;
}

export async function updateCompany(
  id: string,
  updates: Partial<Company>
): Promise<Company | null> {
  const companies = await loadRaw();

  const index = companies.findIndex((c) => c.id === id);
  if (index === -1) return null;

  const updated = {
    ...companies[index],
    ...updates,
    updated_at: now(),
  };

  companies[index] = updated;
  await saveRaw(companies);

  return updated;
}

export async function deleteCompany(id: string): Promise<void> {
  const companies = await loadRaw();
  const filtered = companies.filter((c) => c.id !== id);
  await saveRaw(filtered);
}