import React from "react";
import { Stack, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuthContext } from "@/contexts/AuthContext";

function SaaSBackButton() {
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
        SaaS Dashboard
      </Text>
    </Pressable>
  );
}

function HeaderSpacer() {
  return <View style={{ width: 8 }} />;
}

export default function SaasLayout() {
  const { role } = useAuthContext();

  if (role !== "platform_admin") {
    return null;
  }

  return (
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
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: "SaaS Dashboard",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="companies"
        options={{
          title: "Companies",
          headerBackVisible: false,
          headerLeft: () => <SaaSBackButton />,
          headerRight: () => <HeaderSpacer />,
        }}
      />
      <Stack.Screen
        name="subscriptions"
        options={{
          title: "Subscriptions",
          headerBackVisible: false,
          headerLeft: () => <SaaSBackButton />,
          headerRight: () => <HeaderSpacer />,
        }}
      />
      <Stack.Screen
        name="usage"
        options={{
          title: "Usage Metrics",
          headerBackVisible: false,
          headerLeft: () => <SaaSBackButton />,
          headerRight: () => <HeaderSpacer />,
        }}
      />
    </Stack>
  );
}