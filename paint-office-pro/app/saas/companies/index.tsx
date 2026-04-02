import React, { useCallback, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { getAllCompanies, Company } from "@/lib/companies";

export default function CompaniesScreen() {
  const router = useRouter();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    const data = await getAllCompanies();
    setCompanies(data);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={load} />
        }
      >
        <Text style={styles.title}>Companies</Text>

        {companies.map((company) => (
          <TouchableOpacity
            key={company.id}
            style={styles.card}
            onPress={() =>
              router.push(`/(saas)/companies/${company.id}` as any)
            }
          >
            <View>
              <Text style={styles.name}>{company.name}</Text>
              <Text style={styles.sub}>
                {company.owner_name || "No owner"}
              </Text>
            </View>

            <Feather name="chevron-right" size={20} color="#64748B" />
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => router.push("/(saas)/companies/create" as any)}
        >
          <Text style={styles.createText}>+ Add Company</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  container: { padding: 16 },
  title: { fontSize: 24, fontWeight: "800", marginBottom: 16 },

  card: {
    backgroundColor: "#FFF",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
  },

  name: { fontSize: 16, fontWeight: "700" },
  sub: { color: "#64748B", marginTop: 4 },

  createBtn: {
    marginTop: 20,
    padding: 16,
    backgroundColor: "#0F172A",
    borderRadius: 16,
    alignItems: "center",
  },

  createText: {
    color: "#FFF",
    fontWeight: "700",
  },
});