import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function InvoicesLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner", "office", "estimator"]}
      requiredPermissions={[
        "canViewInvoices",
        "canCreateInvoices",
        "canRecordPayments",
      ]}
      fallbackPath="/"
    >
      <Slot />
    </ProtectedRoute>
  );
}