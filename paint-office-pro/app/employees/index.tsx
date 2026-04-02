import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as employeesLib from "@/lib/employees";

type Employee = {
  id?: string;
  name?: string;
  fullName?: string;
  role?: string;
  status?: string;
};

function normalize(value: any) {
  return String(value || "").trim();
}

function isOwner(role?: string) {
  return normalize(role).toLowerCase() === "owner";
}

function getName(emp: Employee) {
  return normalize(emp.fullName) || normalize(emp.name) || "Employee";
}

export default function EmployeesListScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<Employee[]>([]);

  const loadEmployees = useCallback(async () => {
    try {
      setLoading(true);

      const data = await employeesLib.loadEmployees?.();

      if (!Array.isArray(data)) {
        setEmployees([]);
        return;
      }

      // 🚨 REMOVE OWNER FROM LIST
      const filtered = data.filter((emp) => !isOwner(emp.role));

      setEmployees(filtered);
    } catch (error) {
      console.error("Failed to load employees:", error);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const openEmployee = (id?: string) => {
    if (!id) return;

    router.push({
      pathname: "/employees/[id]",
      params: { id },
    });
  };

  const createEmployee = () => {
    router.push("/employees/create");
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ActivityIndicator style={{ marginTop: 40 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>Employees</Text>

        <TouchableOpacity style={styles.addButton} onPress={createEmployee}>
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {employees.length === 0 ? (
        <View style={styles.empty}>
          <Text>No employees yet</Text>
        </View>
      ) : (
        <FlatList
          data={employees}
          keyExtractor={(item) => normalize(item.id)}
          contentContainerStyle={{ padding: 16 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => openEmployee(item.id)}
            >
              <Text style={styles.name}>{getName(item)}</Text>
              <Text style={styles.role}>
                {normalize(item.role) || "employee"}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#FFF",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
  },
  addButton: {
    backgroundColor: "#111827",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: "#FFF",
    fontWeight: "700",
  },
  empty: {
    alignItems: "center",
    marginTop: 40,
  },
  card: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  name: {
    fontSize: 16,
    fontWeight: "700",
  },
  role: {
    color: "#6B7280",
    marginTop: 4,
    textTransform: "capitalize",
  },
});