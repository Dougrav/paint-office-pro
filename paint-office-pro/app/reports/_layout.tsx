import React from "react";
import { Slot } from "expo-router";
import ProtectedRoute from "@/components/ProtectedRoute";

export default function ReportsLayout() {
  return (
    <ProtectedRoute
      allowedRoles={["owner", "office"]}
      fallbackPath="/"
    >
      <Slot />
    </ProtectedRoute>
  );
}