import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function EmployeesLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner"]}
      requiredPermissions={["canManageEmployees"]}
      fallbackPath="/"
      requireAllPermissions={false}
    >
      <Slot />
    </ProtectedRoute>
  );
}