import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCurrentCompanyId } from "./customers";

export type AppUserRole =
  | "owner"
  | "admin"
  | "office"
  | "estimator"
  | "employee"
  | "subcontractor";

type CurrentUser = {
  id: string;
  email?: string;
  company_id?: string;
  role?: AppUserRole;
};

type CompanyUserRecord = {
  id: string;
  user_id?: string;
  email?: string;
  company_id: string;
  role: AppUserRole;
  status?: string;
};

export const getCurrentUserRole = async (): Promise<AppUserRole | null> => {
  try {
    const companyId = await getCurrentCompanyId();
    if (!companyId) return null;

    const currentUserRaw = await AsyncStorage.getItem("@app_current_user");
    if (!currentUserRaw) return null;

    const currentUser: CurrentUser = JSON.parse(currentUserRaw);

    if (currentUser.role) {
      return currentUser.role;
    }

    const companyUsersRaw = await AsyncStorage.getItem("@app_company_users");
    if (!companyUsersRaw) return null;

    const companyUsers: CompanyUserRecord[] = JSON.parse(companyUsersRaw);

    const match = companyUsers.find((user) => {
      const sameCompany = user.company_id === companyId;
      const sameUserId =
        currentUser.id && user.user_id && user.user_id === currentUser.id;
      const sameEmail =
        currentUser.email &&
        user.email &&
        user.email.toLowerCase() === currentUser.email.toLowerCase();

      return sameCompany && (sameUserId || sameEmail);
    });

    return match?.role ?? null;
  } catch (error) {
    console.error("Error getting current user role:", error);
    return null;
  }
};

export const isOwnerOrAdmin = async (): Promise<boolean> => {
  const role = await getCurrentUserRole();
  return role === "owner" || role === "admin";
};