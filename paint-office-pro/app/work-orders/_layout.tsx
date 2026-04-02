import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function WorkOrdersLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner", "office", "estimator", "employee", "subcontractor"]}
      requiredPermissions={[
        "canViewWorkOrders",
        "canEditWorkOrders",
        "canStartEndJobs",
        "canCompleteWorkOrders",
      ]}
      fallbackPath="/"
    >
      <Slot />
    </ProtectedRoute>
  );
}