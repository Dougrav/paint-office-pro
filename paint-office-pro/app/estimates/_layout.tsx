import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function EstimatesLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner", "office", "estimator"]}
      requiredPermissions={["canCreateEstimates", "canEditEstimates"]}
      fallbackPath="/"
    >
      <Slot />
    </ProtectedRoute>
  );
}