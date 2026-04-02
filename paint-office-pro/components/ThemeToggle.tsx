import React from "react";
import { TouchableOpacity } from "react-native";
import { useColorScheme } from "nativewind";
import { Sun, Moon } from "lucide-react-native";

export function ThemeToggle() {
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";

  return (
    <TouchableOpacity
      onPress={() => setColorScheme(isDark ? "light" : "dark")}
      style={{ padding: 8 }}
    >
      {isDark ? <Sun size={24} color="#111827" /> : <Moon size={24} color="#111827" />}
    </TouchableOpacity>
  );
}