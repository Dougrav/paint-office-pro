import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Plus,
  Search,
  ClipboardList,
  ChevronRight,
  CalendarDays,
  User,
  CircleDot,
} from "lucide-react-native";
import { loadWorkOrders, type WorkOrder } from "@/lib/workOrders";

function normalizeText(value: any): string {
  return String(value || "").trim();
}

function formatStatus(status: string): string {
  const safe = normalizeText(status).toLowerCase();
  if (!safe) return "Pending";

  return safe
    .split("-")
    .join(" ")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatScheduledDate(value: string): string {
  const safe = normalizeText(value);

  if (!safe || safe === "Not scheduled") {
    return "Not scheduled";
  }

  return safe;
}

export default function WorkOrdersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    customerId?: string | string[];
    customerName?: string | string[];
    refresh?: string | string[];
  }>();

  const selectedCustomerId = Array.isArray(params.customerId)
    ? params.customerId[0]
    : params.customerId;

  const selectedCustomerName = Array.isArray(params.customerName)
    ? params.customerName[0]
    : params.customerName;

  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const loadData = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) setLoading(true);

      const data = await loadWorkOrders();
      setWorkOrders(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load work orders:", error);
      Alert.alert("Error", "Failed to load work orders.");
      setWorkOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData(true);
    }, [loadData])
  );

  useFocusEffect(
    useCallback(() => {
      if (params.refresh) {
        loadData();
      }
    }, [params.refresh, loadData])
  );

  const filteredWorkOrders = useMemo(() => {
    const searchTerm = normalizeText(search).toLowerCase();

    let list = [...workOrders];

    if (selectedCustomerId) {
      list = list.filter(
        (order) => String(order.customer_id || "") === String(selectedCustomerId)
      );
    }

    if (!searchTerm) return list;

    return list.filter((order) => {
      const workOrderNumber = normalizeText(order.workOrderNumber).toLowerCase();
      const customerName = normalizeText(order.customerName).toLowerCase();
      const description = normalizeText(order.description).toLowerCase();
      const status = normalizeText(order.status).toLowerCase();
      const scheduledDate = normalizeText(order.scheduledDate).toLowerCase();
      const location = normalizeText(order.location).toLowerCase();

      return (
        workOrderNumber.includes(searchTerm) ||
        customerName.includes(searchTerm) ||
        description.includes(searchTerm) ||
        status.includes(searchTerm) ||
        scheduledDate.includes(searchTerm) ||
        location.includes(searchTerm)
      );
    });
  }, [workOrders, search, selectedCustomerId]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const handleOpenWorkOrder = useCallback(
    (order: WorkOrder) => {
      if (!order.id) {
        Alert.alert("Missing Work Order ID", "This work order cannot be opened.");
        return;
      }

      router.push({
        pathname: "/work-order/[id]",
        params: { id: String(order.id) },
      });
    },
    [router]
  );

  const handleCreateWorkOrder = useCallback(() => {
    if (selectedCustomerId) {
      router.push({
        pathname: "/work-order-create",
        params: {
          customerId: String(selectedCustomerId),
          customerName: selectedCustomerName || "",
        },
      });
      return;
    }

    router.push("/work-order-create");
  }, [router, selectedCustomerId, selectedCustomerName]);

  const renderEmpty = () => {
    if (loading) return null;

    return (
      <View className="flex-1 items-center justify-center px-6 py-16">
        <View className="w-16 h-16 rounded-full bg-gray-100 items-center justify-center mb-4">
          <ClipboardList size={28} color="#111827" />
        </View>

        <Text className="text-xl font-bold text-gray-900 mb-2">
          {search.trim()
            ? "No matching work orders"
            : selectedCustomerId
            ? "No work orders for this customer"
            : "No work orders yet"}
        </Text>

        <Text className="text-sm text-gray-600 text-center mb-6">
          {search.trim()
            ? "Try a different search term."
            : "Create a work order to get started."}
        </Text>

        {!search.trim() ? (
          <TouchableOpacity
            onPress={handleCreateWorkOrder}
            className="bg-black px-5 py-3 rounded-xl"
          >
            <Text className="text-white font-semibold">Create Work Order</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderItem = ({ item }: { item: WorkOrder }) => {
    return (
      <TouchableOpacity
        onPress={() => handleOpenWorkOrder(item)}
        activeOpacity={0.85}
        className="bg-white border border-gray-200 rounded-2xl p-4 mb-3"
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-lg font-bold text-gray-900">
              {item.workOrderNumber || "Work Order"}
            </Text>

            <View className="flex-row items-center mt-3">
              <User size={15} color="#6B7280" />
              <Text className="text-sm text-gray-700 ml-2 flex-1">
                {item.customerName || "Unknown Customer"}
              </Text>
            </View>

            {normalizeText(item.description) ? (
              <Text className="text-sm text-gray-700 mt-2">
                {item.description}
              </Text>
            ) : null}

            <View className="flex-row items-center mt-2">
              <CircleDot size={15} color="#6B7280" />
              <Text className="text-sm text-gray-700 ml-2">
                {formatStatus(item.status)}
              </Text>
            </View>

            <View className="flex-row items-center mt-2">
              <CalendarDays size={15} color="#6B7280" />
              <Text className="text-sm text-gray-700 ml-2 flex-1">
                {formatScheduledDate(item.scheduledDate)}
              </Text>
            </View>

            {normalizeText(item.location) ? (
              <Text className="text-sm text-gray-600 mt-2">{item.location}</Text>
            ) : null}
          </View>

          <View className="pt-1">
            <ChevronRight size={18} color="#9CA3AF" />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <View className="px-4 pt-3 pb-4 bg-white border-b border-gray-200">
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-1 pr-3">
            <Text className="text-3xl font-bold text-gray-900">
              Work Orders
            </Text>

            {selectedCustomerId ? (
              <Text className="text-sm text-gray-600 mt-1">
                {selectedCustomerName
                  ? `Filtered for ${selectedCustomerName}`
                  : "Filtered by customer"}
              </Text>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={handleCreateWorkOrder}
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
            placeholder="Search work orders"
            placeholderTextColor="#9CA3AF"
            className="flex-1 ml-2 text-base text-gray-900"
          />
        </View>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" />
          <Text className="text-gray-600 mt-3">Loading work orders...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredWorkOrders}
          keyExtractor={(item, index) =>
            String(item.id || `${item.workOrderNumber}-${index}`)
          }
          renderItem={renderItem}
          contentContainerStyle={{
            padding: 16,
            paddingBottom: 120,
            flexGrow: filteredWorkOrders.length === 0 ? 1 : 0,
          }}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
          keyboardShouldPersistTaps="handled"
        />
      )}
    </SafeAreaView>
  );
}