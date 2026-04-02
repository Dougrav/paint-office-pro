import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function CustomersLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner", "office", "estimator"]}
      requiredPermissions={["canViewCustomers", "canEditCustomers"]}
      fallbackPath="/"
    >
      <Slot />
    </ProtectedRoute>
  );
}