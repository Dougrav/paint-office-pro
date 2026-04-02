import React from "react";
import { View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function DevAuthScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Text
          style={{
            fontSize: 24,
            fontWeight: "700",
            color: "#111827",
            marginBottom: 8,
          }}
        >
          Dev Auth
        </Text>

        <Text
          style={{
            fontSize: 16,
            color: "#6B7280",
            textAlign: "center",
          }}
        >
          Dev auth screen loaded successfully.
        </Text>
      </View>
    </SafeAreaView>
  );
}