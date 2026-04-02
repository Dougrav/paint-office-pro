import React, { useCallback, useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import * as subcontractorsLib from "@/lib/subcontractors";

type Subcontractor = {
  id?: string;
  name?: string;
  fullName?: string;
  companyName?: string;
  company?: string;
  tradeType?: string;
  trade?: string;
  serviceType?: string;
};

function getName(item: Subcontractor) {
  return (
    item.fullName ||
    item.name ||
    item.companyName ||
    item.company ||
    "Unnamed"
  );
}

function getTrade(item: Subcontractor) {
  return (
    item.tradeType ||
    item.trade ||
    item.serviceType ||
    "No trade"
  );
}

export default function SubcontractorListScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [list, setList] = useState<Subcontractor[]>([]);

  const load = useCallback(async () => {
    try {
      setLoading(true);

      let data: Subcontractor[] = [];

      if (typeof (subcontractorsLib as any).loadSubcontractors === "function") {
        const res = await (subcontractorsLib as any).loadSubcontractors();
        if (Array.isArray(res)) data = res;
      }

      setList(data);
    } catch (err) {
      console.error("Failed to load subcontractors", err);
      setList([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>Subcontractors</Text>

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push("/subcontractors/create")}
        >
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {list.length === 0 ? (
            <Text style={styles.emptyText}>
              No subcontractors yet.
            </Text>
          ) : (
            list.map((item) => {
              const id = item.id || "";

              return (
                <TouchableOpacity
                  key={id}
                  style={styles.card}
                  onPress={() =>
                    router.push({
                      pathname: "/subcontractors/[id]",
                      params: { id },
                    })
                  }
                >
                  <Text style={styles.name}>{getName(item)}</Text>
                  <Text style={styles.trade}>{getTrade(item)}</Text>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
  },
  addButton: {
    backgroundColor: "#16A34A",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  content: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  name: {
    fontSize: 16,
    fontWeight: "700",
  },
  trade: {
    marginTop: 4,
    color: "#6B7280",
  },
  emptyText: {
    textAlign: "center",
    marginTop: 40,
    color: "#6B7280",
  },
  loadingWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});