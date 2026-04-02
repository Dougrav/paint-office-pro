import React from "react";
import { Stack, useRouter } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as AuthContextModule from "@/contexts/AuthContext";
import * as ThemeProviderModule from "@/components/ThemeProvider";

const AuthProvider =
  (AuthContextModule as any).AuthProvider ||
  (AuthContextModule as any).default ||
  React.Fragment;

const useAuthContext = (AuthContextModule as any).useAuthContext;

const ThemeProvider =
  (ThemeProviderModule as any).ThemeProvider ||
  (ThemeProviderModule as any).default ||
  React.Fragment;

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

function AppNavigator() {
  const { isReady, isSignedIn, role } = useAuthContext();

  if (!isReady) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F8FAFC",
        }}
      >
        <ActivityIndicator size="large" color="#111827" />
      </View>
    );
  }

  const isPlatformAdmin = role === "platform_admin";

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: "#F8FAFC",
        },
      }}
    >
      {!isSignedIn ? (
        <Stack.Screen name="(auth)" />
      ) : isPlatformAdmin ? (
        <Stack.Screen name="(saas)" />
      ) : (
        <>
          <Stack.Screen name="(tabs)" />

          <Stack.Screen
            name="customers/create"
            options={{
              headerShown: true,
              title: "New Customer",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />
          <Stack.Screen
            name="customers/edit"
            options={{
              headerShown: true,
              title: "Edit Customer",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />
          <Stack.Screen
            name="customers/[id]"
            options={{
              headerShown: true,
              title: "Customer Details",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />

          <Stack.Screen
            name="estimate-builder"
            options={{
              headerShown: true,
              title: "New Estimate",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />
          <Stack.Screen
            name="estimate-detail/[id]"
            options={{
              headerShown: true,
              title: "Estimate Details",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />

          <Stack.Screen
            name="work-order-create"
            options={{
              headerShown: true,
              title: "New Work Order",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />
          <Stack.Screen
            name="work-order/[id]"
            options={{
              headerShown: true,
              title: "Work Order Details",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />

          <Stack.Screen
            name="invoices/create"
            options={{
              headerShown: true,
              title: "New Invoice",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />
          <Stack.Screen
            name="invoices/[id]"
            options={{
              headerShown: true,
              title: "Invoice Details",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />

          <Stack.Screen
            name="change-orders/create"
            options={{
              headerShown: true,
              title: "New Change Order",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />
          <Stack.Screen
            name="change-orders/[id]"
            options={{
              headerShown: true,
              title: "Change Order Details",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />

          <Stack.Screen
            name="owner/create"
            options={{
              headerShown: true,
              title: "Company Settings",
              headerBackVisible: false,
              headerLeft: () => <DashboardBackButton />,
              headerRight: () => <HeaderSpacer />,
              headerShadowVisible: false,
              headerStyle: { backgroundColor: "#FFFFFF" },
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "700",
                color: "#0F172A",
              },
              headerTintColor: "#0F172A",
            }}
          />
        </>
      )}
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <AppNavigator />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}