import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function ScheduleLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner", "office", "estimator", "employee", "subcontractor"]}
      requiredPermissions={["canViewSchedule", "canScheduleWorkOrders"]}
      fallbackPath="/"
    >
      <Slot />
    </ProtectedRoute>
  );
}