import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function SubcontractorsLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner"]}
      requiredPermissions={["canManageSubcontractors"]}
      fallbackPath="/"
    >
      <Slot />
    </ProtectedRoute>
  );
}