import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function OwnerLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner"]}
      requiredPermissions={["canManageCompanySettings"]}
      fallbackPath="/"
    >
      <Slot />
    </ProtectedRoute>
  );
}