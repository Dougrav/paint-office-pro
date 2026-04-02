import React from "react";
import { Stack, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ProtectedRoute from "@/components/ProtectedRoute";

function DashboardBackButton() {
  const router = useRouter();

  return (
    <Pressable
      onPress={() => router.replace("/")}
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 6,
        paddingRight: 10,
      }}
    >
      <Ionicons name="arrow-back" size={22} color="#0F172A" />
      <Text
        style={{
          marginLeft: 4,
          fontSize: 16,
          fontWeight: "700",
          color: "#0F172A",
        }}
      >
        Dashboard
      </Text>
    </Pressable>
  );
}

function HeaderSpacer() {
  return <View style={{ width: 8 }} />;
}

export default function TabsLayout() {
  return (
    <ProtectedRoute>
      <Stack
        screenOptions={{
          headerShown: true,
          headerShadowVisible: false,
          headerStyle: {
            backgroundColor: "#FFFFFF",
          },
          headerTitleStyle: {
            fontSize: 18,
            fontWeight: "700",
            color: "#0F172A",
          },
          headerTintColor: "#0F172A",
          contentStyle: {
            backgroundColor: "#F8FAFC",
          },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            title: "Dashboard",
            headerShown: false,
          }}
        />

        <Stack.Screen
          name="customers"
          options={{
            title: "Customers",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="estimates"
          options={{
            title: "Estimates",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="schedule"
          options={{
            title: "Schedule",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="work-orders"
          options={{
            title: "Work Orders",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="invoices"
          options={{
            title: "Invoices",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="employees"
          options={{
            title: "Employees",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="subcontractors"
          options={{
            title: "Subcontractors",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="owner"
          options={{
            title: "Owner",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="pricing"
          options={{
            title: "Pricing",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />

        <Stack.Screen
          name="branding"
          options={{
            title: "Branding",
            headerBackVisible: false,
            headerLeft: () => <DashboardBackButton />,
            headerRight: () => <HeaderSpacer />,
          }}
        />
      </Stack>
    </ProtectedRoute>
  );
}