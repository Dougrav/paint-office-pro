import React, { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuthContext } from "@/contexts/AuthContext";

type PermissionKey =
  | "canViewCustomers"
  | "canEditCustomers"
  | "canCreateEstimates"
  | "canEditEstimates"
  | "canViewSchedule"
  | "canScheduleWorkOrders"
  | "canAssignWorkOrders"
  | "canViewWorkOrders"
  | "canEditWorkOrders"
  | "canStartEndJobs"
  | "canCompleteWorkOrders"
  | "canCreateInvoices"
  | "canViewInvoices"
  | "canRecordPayments"
  | "canManageEmployees"
  | "canManageSubcontractors"
  | "canManageCompanySettings";

type ProtectedRouteProps = {
  children: React.ReactNode;
  allowedRoles?: Array<"owner" | "office" | "estimator" | "employee" | "subcontractor">;
  requiredPermissions?: PermissionKey[];
  requireAllPermissions?: boolean;
  fallbackPath?: string;
};

function LoadingScreen() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "#F8FAFC",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <ActivityIndicator size="large" color="#111827" />
      <Text
        style={{
          marginTop: 12,
          fontSize: 14,
          fontWeight: "600",
          color: "#475569",
        }}
      >
        Checking access...
      </Text>
    </View>
  );
}

export default function ProtectedRoute({
  children,
  allowedRoles,
  requiredPermissions,
  requireAllPermissions = false,
  fallbackPath = "/",
}: ProtectedRouteProps) {
  const router = useRouter();
  const { isReady, isSignedIn, role, permissions } = useAuthContext();

  const hasAllowedRole =
    !allowedRoles || allowedRoles.length === 0
      ? true
      : !!role && allowedRoles.includes(role);

  const hasRequiredPermissions =
    !requiredPermissions || requiredPermissions.length === 0
      ? true
      : requireAllPermissions
      ? requiredPermissions.every((key) => Boolean(permissions[key]))
      : requiredPermissions.some((key) => Boolean(permissions[key]));

  const hasAccess = isSignedIn && hasAllowedRole && hasRequiredPermissions;

  useEffect(() => {
    if (!isReady) return;

    if (!isSignedIn) {
      router.replace("/(auth)/login" as any);
      return;
    }

    if (!hasAccess) {
      router.replace(fallbackPath as any);
    }
  }, [isReady, isSignedIn, hasAccess, fallbackPath, router]);

  if (!isReady || !isSignedIn || !hasAccess) {
    return <LoadingScreen />;
  }

  return <>{children}</>;
}