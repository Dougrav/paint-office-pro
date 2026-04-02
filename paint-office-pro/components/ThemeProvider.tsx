import React from "react";
import { View } from "react-native";

type ThemeProviderProps = {
  children: React.ReactNode;
};

export default function ThemeProvider({ children }: ThemeProviderProps) {
  return <View style={{ flex: 1 }}>{children}</View>;
}