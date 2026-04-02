import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  SafeAreaView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Calculator,
  ChevronRight,
  FileText,
  Plus,
  Search,
  User,
} from "lucide-react-native";

import {
  loadEstimates,
  getEstimateTotal,
  type Estimate,
} from "@/lib/estimates";
import { loadCustomers, type Customer } from "@/lib/customers";

function parseAmountToNumber(value?: string): number {
  if (!value) return 0;
  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDate(value?: string): string {
  if (!value) return "-";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "-";
  return date.toLocaleDateString();
}

function getEstimateTitle(item: Estimate): string {
  if (item.estimate_type === "package") {
    return `Package Estimate`;
  }

  if (Array.isArray(item.lineItems) && item.lineItems.length > 0) {
    return `Custom Estimate`;
  }

  return `Estimate`;
}

function getCustomerNameById(
  customerId: string,
  customerMap: Record<string, Customer>
): string {
  const customer = customerMap[customerId];
  return customer?.name || "Unknown Customer";
}

export default function EstimatesScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    customerId?: string | string[];
    customerName?: string | string[];
  }>();

  const selectedCustomerId = Array.isArray(params.customerId)
    ? params.customerId[0]
    : params.customerId;

  const selectedCustomerName = Array.isArray(params.customerName)
    ? params.customerName[0]
    : params.customerName;

  const [estimates, setEstimates] = useState<Estimate[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const loadData = useCallback(
    async (showLoader = false) => {
      try {
        if (showLoader) setLoading(true);

        const [estimateData, customerData] = await Promise.all([
          loadEstimates(),
          loadCustomers(),
        ]);

        const estimateList = Array.isArray(estimateData) ? estimateData : [];
        const customerList = Array.isArray(customerData) ? customerData : [];

        const filteredByCustomer = selectedCustomerId
          ? estimateList.filter((item) => item.customer_id === selectedCustomerId)
          : estimateList;

        const sorted = [...filteredByCustomer].sort((a, b) => {
          const aTime = new Date(a.updated_at || a.created_at || 0).getTime();
          const bTime = new Date(b.updated_at || b.created_at || 0).getTime();
          return bTime - aTime;
        });

        setEstimates(sorted);
        setCustomers(customerList);
      } catch (error) {
        console.error("Failed to load estimates:", error);
        Alert.alert("Error", "Failed to load estimates.");
        setEstimates([]);
        setCustomers([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedCustomerId]
  );

  useFocusEffect(
    useCallback(() => {
      loadData(true);
    }, [loadData])
  );

  const customerMap = useMemo(() => {
    const map: Record<string, Customer> = {};
    for (const customer of customers) {
      map[customer.id] = customer;
    }
    return map;
  }, [customers]);

  const filteredEstimates = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return estimates;

    return estimates.filter((item) => {
      const title = getEstimateTitle(item).toLowerCase();
      const customerName = getCustomerNameById(item.customer_id, customerMap).toLowerCase();
      const status = String(item.status || "").toLowerCase();
      const amount = String(getEstimateTotal(item) || "").toLowerCase();
      const estimateType = String(item.estimate_type || "").toLowerCase();

      return (
        title.includes(term) ||
        customerName.includes(term) ||
        status.includes(term) ||
        amount.includes(term) ||
        estimateType.includes(term)
      );
    });
  }, [estimates, search, customerMap]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const handleCreateEstimate = useCallback(() => {
    if (selectedCustomerId) {
      router.push({
        pathname: "/estimate-builder",
        params: {
          customerId: selectedCustomerId,
          customerName: selectedCustomerName || "",
        },
      });
      return;
    }

    router.push("/estimate-builder");
  }, [router, selectedCustomerId, selectedCustomerName]);

  const handleOpenEstimate = useCallback(
    (estimate: Estimate) => {
      router.push({
        pathname: "/estimate-detail/[id]",
        params: { id: String(estimate.id) },
      });
    },
    [router]
  );

  const renderEmpty = () => {
    if (loading) return null;

    return (
      <View className="flex-1 items-center justify-center px-6 py-16">
        <View className="w-16 h-16 rounded-full bg-gray-100 items-center justify-center mb-4">
          <Calculator size={28} color="#111827" />
        </View>

        <Text className="text-xl font-bold text-gray-900 mb-2">
          {search.trim() ? "No matching estimates" : "No estimates yet"}
        </Text>

        <Text className="text-sm text-gray-600 text-center mb-6">
          {search.trim()
            ? "Try a different search term."
            : selectedCustomerId
              ? "Create the first estimate for this customer."
              : "Create your first estimate to get started."}
        </Text>

        <TouchableOpacity
          onPress={handleCreateEstimate}
          className="bg-black px-5 py-3 rounded-xl"
        >
          <Text className="text-white font-semibold">Create Estimate</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderEstimate = ({ item }: { item: Estimate }) => {
    const totalLabel = getEstimateTotal(item);
    const totalNumber = parseAmountToNumber(totalLabel);
    const customerName = getCustomerNameById(item.customer_id, customerMap);
    const title = getEstimateTitle(item);
    const status = item.status || "draft";
    const selectedPackage =
      item.estimate_type === "package" ? item.selected_package || "package1" : "";

    return (
      <TouchableOpacity
        onPress={() => handleOpenEstimate(item)}
        className="bg-white border border-gray-200 rounded-2xl p-4 mb-3"
        activeOpacity={0.85}
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-lg font-bold text-gray-900">{title}</Text>

            <View className="flex-row items-center mt-3">
              <User size={15} color="#6B7280" />
              <Text className="text-sm text-gray-700 ml-2 flex-1">
                {customerName}
              </Text>
            </View>

            <View className="flex-row items-center mt-2">
              <FileText size={15} color="#6B7280" />
              <Text className="text-sm text-gray-700 ml-2 flex-1 capitalize">
                {status}
              </Text>
            </View>

            {selectedPackage ? (
              <Text className="text-sm text-gray-500 mt-2 capitalize">
                Selected: {selectedPackage}
              </Text>
            ) : null}

            <Text className="text-sm text-gray-500 mt-2">
              Date: {formatDate(item.date || item.updated_at || item.created_at)}
            </Text>
          </View>

          <View className="items-end pt-1">
            <Text className="text-base font-bold text-gray-900">
              {totalNumber > 0 ? totalLabel : "$0.00"}
            </Text>
            <View className="mt-3">
              <ChevronRight size={18} color="#9CA3AF" />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50">
        <View className="px-4 pt-3 pb-4 bg-white border-b border-gray-200">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-3xl font-bold text-gray-900">Estimates</Text>
              {selectedCustomerName ? (
                <Text className="text-sm text-gray-500 mt-1">
                  {selectedCustomerName}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={handleCreateEstimate}
              className="bg-black px-4 py-2 rounded-xl flex-row items-center"
            >
              <Plus size={16} color="#FFFFFF" />
              <Text className="text-white font-semibold ml-2">New</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" />
          <Text className="text-gray-600 mt-3">Loading estimates...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <View className="px-4 pt-3 pb-4 bg-white border-b border-gray-200">
        <View className="flex-row items-center justify-between mb-4">
          <View>
            <Text className="text-3xl font-bold text-gray-900">Estimates</Text>
            {selectedCustomerName ? (
              <Text className="text-sm text-gray-500 mt-1">
                {selectedCustomerName}
              </Text>
            ) : (
              <Text className="text-sm text-gray-500 mt-1">
                {filteredEstimates.length} shown
              </Text>
            )}
          </View>

          <TouchableOpacity
            onPress={handleCreateEstimate}
            className="bg-black px-4 py-2 rounded-xl flex-row items-center"
          >
            <Plus size={16} color="#FFFFFF" />
            <Text className="text-white font-semibold ml-2">New</Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center bg-gray-100 rounded-xl px-3 py-3">
          <Search size={18} color="#6B7280" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search estimates"
            placeholderTextColor="#9CA3AF"
            className="flex-1 ml-2 text-base text-gray-900"
          />
        </View>
      </View>

      <FlatList
        data={filteredEstimates}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderEstimate}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: 120,
          flexGrow: filteredEstimates.length === 0 ? 1 : 0,
        }}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        keyboardShouldPersistTaps="handled"
      />
    </SafeAreaView>
  );
}