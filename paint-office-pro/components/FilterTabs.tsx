import React from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";

type FilterTabsProps = {
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
};

export function FilterTabs({ options, selected, onSelect }: FilterTabsProps) {
  return (
    <View className="mb-6">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12 }}
      >
        {options.map((option) => (
          <TouchableOpacity
            key={option}
            onPress={() => onSelect(option)}
            className={`flex-1 items-center justify-center py-2 px-4 border rounded-full ${
              selected === option
                ? "bg-primary border-primary"
                : "bg-card border-border"
            }`}
            style={{ minWidth: 70 }}
          >
            <Text
              className={`text-sm font-medium ${
                selected === option
                  ? "text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              {option}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}
