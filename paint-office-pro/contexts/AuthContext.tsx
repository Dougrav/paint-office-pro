import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const AUTH_STORAGE_KEY = "@paint_office_auth_v2";
const COMPANIES_STORAGE_KEY = "@paint_office_companies_v2";
const USERS_STORAGE_KEY = "@paint_office_users_v2";
const PLATFORM_ADMIN_BOOTSTRAPPED_KEY = "@paint_office_platform_admin_bootstrapped";

export type AuthRole =
  | "platform_admin"
  | "owner"
  | "office"
  | "estimator"
  | "employee"
  | "subcontractor";

export type EmployeeRole = "office" | "estimator" | "employee" | "subcontractor";

export const EMPLOYEE_ROLES: EmployeeRole[] = [
  "office",
  "estimator",
  "employee",
  "subcontractor",
];

export type AuthPermissions = {
  canViewCustomers: boolean;
  canEditCustomers: boolean;
  canCreateEstimates: boolean;
  canEditEstimates: boolean;
  canViewSchedule: boolean;
  canScheduleWorkOrders: boolean;
  canAssignWorkOrders: boolean;
  canViewWorkOrders: boolean;
  canEditWorkOrders: boolean;
  canStartEndJobs: boolean;
  canCompleteWorkOrders: boolean;
  canCreateInvoices: boolean;
  canViewInvoices: boolean;
  canRecordPayments: boolean;
  canManageEmployees: boolean;
  canManageSubcontractors: boolean;
  canManageCompanySettings: boolean;
  canAccessSaasDashboard: boolean;
  canManageCompanies: boolean;
  canManageSubscriptions: boolean;
  canViewUsageMetrics: boolean;
  canManagePlatformSettings: boolean;
};

export type AccountType = "platform_admin" | "owner" | "staff";

export type AuthCompany = {
  id: string;
  companyName: string;
  ownerUserId: string;
  email?: string;
  phone?: string;
  created_at: string;
  updated_at: string;
};

export type AuthUser = {
  id: string;
  companyId: string;
  accountType: AccountType;
  role: AuthRole;
  fullName: string;
  name: string;
  email: string;
  password?: string;
  status: "active" | "invited" | "inactive";
  invitedByUserId?: string;
  linkedEmployeeId?: string;
  permissions: AuthPermissions;
  created_at: string;
  updated_at: string;
};

export type AuthSession = {
  userId: string;
  companyId: string;
  role: AuthRole;
  accountType: AccountType;
  signedInAt: string;
};

export type InviteStaffInput = {
  fullName: string;
  email: string;
  role: EmployeeRole;
  permissions?: Partial<AuthPermissions>;
  linkedEmployeeId?: string;
};

export type RegisterOwnerInput = {
  companyName: string;
  fullName: string;
  email: string;
  password: string;
  phone?: string;
};

export type AcceptInviteInput = {
  email: string;
  password: string;
};

export type SignInInput = {
  email: string;
  password: string;
};

export type AuthContextType = {
  isReady: boolean;
  isSignedIn: boolean;
  user: AuthUser | null;
  company: AuthCompany | null;
  role: AuthRole | null;
  permissions: AuthPermissions;
  accountType: AccountType | null;
  sessionVersion: number;

  signIn: (input: SignInInput) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;

  registerOwnerAccount: (
    input: RegisterOwnerInput
  ) => Promise<{ ok: boolean; error?: string }>;

  inviteStaffAccount: (
    input: InviteStaffInput
  ) => Promise<{ ok: boolean; error?: string; invitedUser?: AuthUser }>;

  acceptInvite: (
    input: AcceptInviteInput
  ) => Promise<{ ok: boolean; error?: string }>;
};

const EMPTY_PERMISSIONS: AuthPermissions = {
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
  canAccessSaasDashboard: false,
  canManageCompanies: false,
  canManageSubscriptions: false,
  canViewUsageMetrics: false,
  canManagePlatformSettings: false,
};

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeText(value: unknown): string {
  return String(value ?? "").trim();
}

function normalizeEmail(value: unknown): string {
  return normalizeText(value).toLowerCase();
}

function getDefaultPermissionsByRole(role: AuthRole): AuthPermissions {
  switch (role) {
    case "platform_admin":
      return {
        ...EMPTY_PERMISSIONS,
        canAccessSaasDashboard: true,
        canManageCompanies: true,
        canManageSubscriptions: true,
        canViewUsageMetrics: true,
        canManagePlatformSettings: true,
      };

    case "owner":
      return {
        canViewCustomers: true,
        canEditCustomers: true,
        canCreateEstimates: true,
        canEditEstimates: true,
        canViewSchedule: true,
        canScheduleWorkOrders: true,
        canAssignWorkOrders: true,
        canViewWorkOrders: true,
        canEditWorkOrders: true,
        canStartEndJobs: true,
        canCompleteWorkOrders: true,
        canCreateInvoices: true,
        canViewInvoices: true,
        canRecordPayments: true,
        canManageEmployees: true,
        canManageSubcontractors: true,
        canManageCompanySettings: true,
        canAccessSaasDashboard: false,
        canManageCompanies: false,
        canManageSubscriptions: false,
        canViewUsageMetrics: false,
        canManagePlatformSettings: false,
      };

    case "office":
      return {
        canViewCustomers: true,
        canEditCustomers: true,
        canCreateEstimates: true,
        canEditEstimates: true,
        canViewSchedule: true,
        canScheduleWorkOrders: true,
        canAssignWorkOrders: true,
        canViewWorkOrders: true,
        canEditWorkOrders: true,
        canStartEndJobs: false,
        canCompleteWorkOrders: false,
        canCreateInvoices: true,
        canViewInvoices: true,
        canRecordPayments: true,
        canManageEmployees: false,
        canManageSubcontractors: false,
        canManageCompanySettings: false,
        canAccessSaasDashboard: false,
        canManageCompanies: false,
        canManageSubscriptions: false,
        canViewUsageMetrics: false,
        canManagePlatformSettings: false,
      };

    case "estimator":
      return {
        canViewCustomers: true,
        canEditCustomers: true,
        canCreateEstimates: true,
        canEditEstimates: true,
        canViewSchedule: true,
        canScheduleWorkOrders: false,
        canAssignWorkOrders: false,
        canViewWorkOrders: true,
        canEditWorkOrders: false,
        canStartEndJobs: false,
        canCompleteWorkOrders: false,
        canCreateInvoices: false,
        canViewInvoices: true,
        canRecordPayments: false,
        canManageEmployees: false,
        canManageSubcontractors: false,
        canManageCompanySettings: false,
        canAccessSaasDashboard: false,
        canManageCompanies: false,
        canManageSubscriptions: false,
        canViewUsageMetrics: false,
        canManagePlatformSettings: false,
      };

    case "employee":
      return {
        ...EMPTY_PERMISSIONS,
        canViewSchedule: true,
        canViewWorkOrders: true,
        canStartEndJobs: true,
        canCompleteWorkOrders: true,
      };

    case "subcontractor":
      return {
        ...EMPTY_PERMISSIONS,
        canViewSchedule: true,
        canViewWorkOrders: true,
        canStartEndJobs: true,
        canCompleteWorkOrders: true,
      };

    default:
      return EMPTY_PERMISSIONS;
  }
}

function mergePermissions(
  base: AuthPermissions,
  overrides?: Partial<AuthPermissions>
): AuthPermissions {
  return {
    ...base,
    ...(overrides || {}),
  };
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

async function ensurePlatformAdminAccount(): Promise<void> {
  try {
    const alreadyBootstrapped = await AsyncStorage.getItem(
      PLATFORM_ADMIN_BOOTSTRAPPED_KEY
    );
    if (alreadyBootstrapped === "true") return;

    const users = await readJson<AuthUser[]>(USERS_STORAGE_KEY, []);
    const existing = users.find(
      (item) => item.role === "platform_admin" || item.accountType === "platform_admin"
    );

    if (existing) {
      await AsyncStorage.setItem(PLATFORM_ADMIN_BOOTSTRAPPED_KEY, "true");
      return;
    }

    const now = new Date().toISOString();

    const platformAdminUser: AuthUser = {
      id: makeId("platform-admin"),
      companyId: "platform",
      accountType: "platform_admin",
      role: "platform_admin",
      fullName: "Platform Admin",
      name: "Platform Admin",
      email: "admin@paintofficepro.com",
      password: "admin1234",
      status: "active",
      permissions: getDefaultPermissionsByRole("platform_admin"),
      created_at: now,
      updated_at: now,
    };

    await writeJson(USERS_STORAGE_KEY, [...users, platformAdminUser]);
    await AsyncStorage.setItem(PLATFORM_ADMIN_BOOTSTRAPPED_KEY, "true");
  } catch (error) {
    console.error("Failed to bootstrap platform admin:", error);
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type AuthProviderProps = {
  children: React.ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [isReady, setIsReady] = useState(false);
  const [sessionVersion, setSessionVersion] = useState(0);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [company, setCompany] = useState<AuthCompany | null>(null);

  const refreshSession = useCallback(async () => {
    try {
      await ensurePlatformAdminAccount();

      const storedSession = await readJson<AuthSession | null>(
        AUTH_STORAGE_KEY,
        null
      );

      if (!storedSession?.userId) {
        setSession(null);
        setUser(null);
        setCompany(null);
        setSessionVersion((prev) => prev + 1);
        return;
      }

      const [allUsers, allCompanies] = await Promise.all([
        readJson<AuthUser[]>(USERS_STORAGE_KEY, []),
        readJson<AuthCompany[]>(COMPANIES_STORAGE_KEY, []),
      ]);

      const matchedUser =
        allUsers.find((item) => item.id === storedSession.userId) || null;

      if (!matchedUser || matchedUser.status !== "active") {
        await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
        setSession(null);
        setUser(null);
        setCompany(null);
        setSessionVersion((prev) => prev + 1);
        return;
      }

      let matchedCompany: AuthCompany | null = null;

      if (matchedUser.accountType !== "platform_admin") {
        matchedCompany =
          allCompanies.find((item) => item.id === storedSession.companyId) || null;

        if (!matchedCompany) {
          await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
          setSession(null);
          setUser(null);
          setCompany(null);
          setSessionVersion((prev) => prev + 1);
          return;
        }
      }

      setSession(storedSession);
      setUser(matchedUser);
      setCompany(matchedCompany);
      setSessionVersion((prev) => prev + 1);
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const signOut = useCallback(async () => {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    setSession(null);
    setUser(null);
    setCompany(null);
    setSessionVersion((prev) => prev + 1);
  }, []);

  const registerOwnerAccount = useCallback(
    async (
      input: RegisterOwnerInput
    ): Promise<{ ok: boolean; error?: string }> => {
      const companyName = normalizeText(input.companyName);
      const fullName = normalizeText(input.fullName);
      const email = normalizeEmail(input.email);
      const password = normalizeText(input.password);
      const phone = normalizeText(input.phone);

      if (!companyName) return { ok: false, error: "Company name is required." };
      if (!fullName) return { ok: false, error: "Owner name is required." };
      if (!email) return { ok: false, error: "Email is required." };
      if (!password) return { ok: false, error: "Password is required." };

      const [allUsers, allCompanies] = await Promise.all([
        readJson<AuthUser[]>(USERS_STORAGE_KEY, []),
        readJson<AuthCompany[]>(COMPANIES_STORAGE_KEY, []),
      ]);

      const existingUser = allUsers.find(
        (item) => normalizeEmail(item.email) === email
      );
      if (existingUser) {
        return { ok: false, error: "An account with that email already exists." };
      }

      const now = new Date().toISOString();
      const ownerUserId = makeId("user");
      const companyId = makeId("company");

      const nextCompany: AuthCompany = {
        id: companyId,
        companyName,
        ownerUserId,
        email,
        phone: phone || undefined,
        created_at: now,
        updated_at: now,
      };

      const nextOwner: AuthUser = {
        id: ownerUserId,
        companyId,
        accountType: "owner",
        role: "owner",
        fullName,
        name: fullName,
        email,
        password,
        status: "active",
        permissions: getDefaultPermissionsByRole("owner"),
        created_at: now,
        updated_at: now,
      };

      await writeJson(COMPANIES_STORAGE_KEY, [...allCompanies, nextCompany]);
      await writeJson(USERS_STORAGE_KEY, [...allUsers, nextOwner]);

      const nextSession: AuthSession = {
        userId: nextOwner.id,
        companyId: nextCompany.id,
        role: nextOwner.role,
        accountType: nextOwner.accountType,
        signedInAt: now,
      };

      await writeJson(AUTH_STORAGE_KEY, nextSession);

      setSession(nextSession);
      setUser(nextOwner);
      setCompany(nextCompany);
      setSessionVersion((prev) => prev + 1);

      return { ok: true };
    },
    []
  );

  const signIn = useCallback(
    async (input: SignInInput): Promise<{ ok: boolean; error?: string }> => {
      const email = normalizeEmail(input.email);
      const password = normalizeText(input.password);

      if (!email) return { ok: false, error: "Email is required." };
      if (!password) return { ok: false, error: "Password is required." };

      const [allUsers, allCompanies] = await Promise.all([
        readJson<AuthUser[]>(USERS_STORAGE_KEY, []),
        readJson<AuthCompany[]>(COMPANIES_STORAGE_KEY, []),
      ]);

      const matchedUser =
        allUsers.find(
          (item) =>
            normalizeEmail(item.email) === email &&
            normalizeText(item.password) === password
        ) || null;

      if (!matchedUser) {
        return { ok: false, error: "Invalid email or password." };
      }

      if (matchedUser.status !== "active") {
        return {
          ok: false,
          error: "This account is not active yet. Accept the invite first.",
        };
      }

      let matchedCompanyId = matchedUser.companyId;

      if (matchedUser.accountType !== "platform_admin") {
        const matchedCompany =
          allCompanies.find((item) => item.id === matchedUser.companyId) || null;

        if (!matchedCompany) {
          return { ok: false, error: "Company account not found." };
        }

        matchedCompanyId = matchedCompany.id;
      }

      const nextSession: AuthSession = {
        userId: matchedUser.id,
        companyId: matchedCompanyId,
        role: matchedUser.role,
        accountType: matchedUser.accountType,
        signedInAt: new Date().toISOString(),
      };

      await writeJson(AUTH_STORAGE_KEY, nextSession);

      setSession(nextSession);
      setUser(matchedUser);
      setCompany(
        matchedUser.accountType === "platform_admin"
          ? null
          : allCompanies.find((item) => item.id === matchedUser.companyId) || null
      );
      setSessionVersion((prev) => prev + 1);

      return { ok: true };
    },
    []
  );

  const inviteStaffAccount = useCallback(
    async (
      input: InviteStaffInput
    ): Promise<{ ok: boolean; error?: string; invitedUser?: AuthUser }> => {
      if (!user || !company) {
        return { ok: false, error: "No active owner session." };
      }

      if (user.role !== "owner") {
        return { ok: false, error: "Only the owner can invite staff." };
      }

      const fullName = normalizeText(input.fullName);
      const email = normalizeEmail(input.email);
      const role = input.role;

      if (!fullName) return { ok: false, error: "Staff name is required." };
      if (!email) return { ok: false, error: "Staff email is required." };

      const allUsers = await readJson<AuthUser[]>(USERS_STORAGE_KEY, []);

      const existingUser = allUsers.find(
        (item) => normalizeEmail(item.email) === email
      );
      if (existingUser) {
        return { ok: false, error: "That email is already in use." };
      }

      const now = new Date().toISOString();

      const invitedUser: AuthUser = {
        id: makeId("user"),
        companyId: company.id,
        accountType: "staff",
        role,
        fullName,
        name: fullName,
        email,
        password: "",
        status: "invited",
        invitedByUserId: user.id,
        linkedEmployeeId: normalizeText(input.linkedEmployeeId) || undefined,
        permissions: mergePermissions(
          getDefaultPermissionsByRole(role),
          input.permissions
        ),
        created_at: now,
        updated_at: now,
      };

      await writeJson(USERS_STORAGE_KEY, [...allUsers, invitedUser]);

      return { ok: true, invitedUser };
    },
    [user, company]
  );

  const acceptInvite = useCallback(
    async (
      input: AcceptInviteInput
    ): Promise<{ ok: boolean; error?: string }> => {
      const email = normalizeEmail(input.email);
      const password = normalizeText(input.password);

      if (!email) return { ok: false, error: "Email is required." };
      if (!password) return { ok: false, error: "Password is required." };

      const allUsers = await readJson<AuthUser[]>(USERS_STORAGE_KEY, []);
      const index = allUsers.findIndex(
        (item) => normalizeEmail(item.email) === email
      );

      if (index === -1) {
        return { ok: false, error: "Invite not found." };
      }

      const invitedUser = allUsers[index];

      if (invitedUser.status !== "invited") {
        return { ok: false, error: "This invite has already been accepted." };
      }

      const activatedUser: AuthUser = {
        ...invitedUser,
        password,
        status: "active",
        updated_at: new Date().toISOString(),
      };

      const nextUsers = [...allUsers];
      nextUsers[index] = activatedUser;

      await writeJson(USERS_STORAGE_KEY, nextUsers);

      return { ok: true };
    },
    []
  );

  const value = useMemo<AuthContextType>(
    () => ({
      isReady,
      isSignedIn: !!user && !!session,
      user,
      company,
      role: user?.role ?? null,
      permissions: user?.permissions ?? EMPTY_PERMISSIONS,
      accountType: user?.accountType ?? null,
      sessionVersion,

      signIn,
      signOut,
      refreshSession,
      registerOwnerAccount,
      inviteStaffAccount,
      acceptInvite,
    }),
    [
      isReady,
      user,
      company,
      session,
      sessionVersion,
      signIn,
      signOut,
      refreshSession,
      registerOwnerAccount,
      inviteStaffAccount,
      acceptInvite,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext(): AuthContextType {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuthContext must be used inside AuthProvider");
  }

  return context;
}