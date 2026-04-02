import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCurrentCompanyId } from "@/lib/customers";

const TEAM_MEMBERS_KEY = "@app_team_members";

export type TeamMemberRole = "office" | "employee" | "subcontractor";

export interface TeamMember {
  id: string;
  company_id: string;
  name: string;
  email?: string;
  phone?: string;
  role: TeamMemberRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ---------- HELPERS ----------

const generateId = (): string => {
  return `${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .substring(2, 9)}`;
};

const normalizeTeamMember = (member: any): TeamMember => {
  return {
    id: String(member?.id || generateId()),
    company_id: String(member?.company_id || ""),
    name: String(member?.name || ""),
    email: member?.email ? String(member.email) : undefined,
    phone: member?.phone ? String(member.phone) : undefined,
    role:
      member?.role === "office" ||
      member?.role === "employee" ||
      member?.role === "subcontractor"
        ? member.role
        : "employee",
    is_active:
      typeof member?.is_active === "boolean" ? member.is_active : true,
    created_at: String(member?.created_at || new Date().toISOString()),
    updated_at: String(member?.updated_at || new Date().toISOString()),
  };
};

// ---------- LOAD ----------

export const loadTeamMembers = async (): Promise<TeamMember[]> => {
  try {
    const companyId = await getCurrentCompanyId();
    const data = await AsyncStorage.getItem(TEAM_MEMBERS_KEY);

    if (!data) return [];

    const parsed = JSON.parse(data);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map(normalizeTeamMember)
      .filter((m) => m.company_id === companyId);
  } catch (error) {
    console.error("Error loading team members:", error);
    return [];
  }
};

export const loadActiveTeamMembers = async (): Promise<TeamMember[]> => {
  const members = await loadTeamMembers();
  return members.filter((m) => m.is_active);
};

export const loadTeamMembersByRole = async (
  role: TeamMemberRole
): Promise<TeamMember[]> => {
  const members = await loadTeamMembers();
  return members.filter((m) => m.role === role);
};

export const getTeamMemberById = async (
  id: string
): Promise<TeamMember | null> => {
  try {
    const members = await loadTeamMembers();
    return members.find((m) => m.id === id) || null;
  } catch (error) {
    console.error("Error getting team member by ID:", error);
    return null;
  }
};

// ---------- SAVE ----------

export const saveTeamMember = async (
  data: Omit<
    TeamMember,
    "id" | "company_id" | "created_at" | "updated_at"
  >
): Promise<TeamMember> => {
  try {
    const companyId = await getCurrentCompanyId();
    const raw = await AsyncStorage.getItem(TEAM_MEMBERS_KEY);
    const allMembers = raw ? JSON.parse(raw) : [];

    const now = new Date().toISOString();

    const newMember = normalizeTeamMember({
      ...data,
      id: generateId(),
      company_id: companyId,
      created_at: now,
      updated_at: now,
    });

    allMembers.push(newMember);

    await AsyncStorage.setItem(
      TEAM_MEMBERS_KEY,
      JSON.stringify(allMembers)
    );

    return newMember;
  } catch (error) {
    console.error("Error saving team member:", error);
    throw error;
  }
};

// ---------- UPDATE ----------

export const updateTeamMember = async (
  id: string,
  updates: Partial<
    Omit<TeamMember, "id" | "company_id" | "created_at">
  >
): Promise<TeamMember | null> => {
  try {
    const companyId = await getCurrentCompanyId();
    const raw = await AsyncStorage.getItem(TEAM_MEMBERS_KEY);
    if (!raw) return null;

    const allMembers = JSON.parse(raw);

    const index = allMembers.findIndex(
      (m: TeamMember) =>
        m.id === id && m.company_id === companyId
    );

    if (index === -1) return null;

    const updated = normalizeTeamMember({
      ...allMembers[index],
      ...updates,
      updated_at: new Date().toISOString(),
    });

    allMembers[index] = updated;

    await AsyncStorage.setItem(
      TEAM_MEMBERS_KEY,
      JSON.stringify(allMembers)
    );

    return updated;
  } catch (error) {
    console.error("Error updating team member:", error);
    return null;
  }
};

// ---------- SEED ----------

export const seedDemoTeamMembersIfNeeded = async (): Promise<void> => {
  try {
    const existing = await loadTeamMembers();

    if (existing.length > 0) return;

    await saveTeamMember({
      name: "Demo Office",
      role: "office",
      is_active: true,
    });

    await saveTeamMember({
      name: "Demo Employee",
      role: "employee",
      is_active: true,
    });

    await saveTeamMember({
      name: "Demo Subcontractor",
      role: "subcontractor",
      is_active: true,
    });
  } catch (error) {
    console.error("Error seeding demo team members:", error);
  }
};