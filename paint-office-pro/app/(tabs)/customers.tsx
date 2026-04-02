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
import { useFocusEffect, useRouter } from "expo-router";
import {
  Plus,
  Search,
  User,
  Phone,
  Mail,
  MapPin,
  ChevronRight,
} from "lucide-react-native";
import {
  loadCustomers,
  getCustomerDefaultPhoneLine,
  getCustomerDefaultEmailLine,
  getCustomerDefaultAddressLine,
  type Customer,
} from "@/lib/customers";

export default function CustomersScreen() {
  const router = useRouter();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const loadData = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) setLoading(true);

      const data = await loadCustomers();
      setCustomers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load customers:", error);
      Alert.alert("Error", "Failed to load customers.");
      setCustomers([]);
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

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return customers;

    return customers.filter((customer) => {
      const name = (customer.name || "").toLowerCase();
      const phone = getCustomerDefaultPhoneLine(customer).toLowerCase();
      const email = getCustomerDefaultEmailLine(customer).toLowerCase();
      const address = getCustomerDefaultAddressLine(customer).toLowerCase();
      const notes = (customer.notes || "").toLowerCase();

      return (
        name.includes(term) ||
        phone.includes(term) ||
        email.includes(term) ||
        address.includes(term) ||
        notes.includes(term)
      );
    });
  }, [customers, search]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const handleOpenCustomer = useCallback(
    (customer: Customer) => {
      router.push({
        pathname: "/customers/[id]",
        params: { id: String(customer.id) },
      });
    },
    [router]
  );

  const handleCreateCustomer = useCallback(() => {
    router.push("/customers/create");
  }, [router]);

  const renderEmpty = () => {
    if (loading) return null;

    return (
      <View className="flex-1 items-center justify-center px-6 py-16">
        <View className="w-16 h-16 rounded-full bg-gray-100 items-center justify-center mb-4">
          <User size={28} color="#111827" />
        </View>

        <Text className="text-xl font-bold text-gray-900 mb-2">
          {search.trim() ? "No matching customers" : "No customers yet"}
        </Text>

        <Text className="text-sm text-gray-600 text-center mb-6">
          {search.trim()
            ? "Try a different search term."
            : "Create your first customer to get started."}
        </Text>

        {!search.trim() ? (
          <TouchableOpacity
            onPress={handleCreateCustomer}
            className="bg-black px-5 py-3 rounded-xl"
          >
            <Text className="text-white font-semibold">Create Customer</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderCustomer = ({ item }: { item: Customer }) => {
    const phone = getCustomerDefaultPhoneLine(item);
    const email = getCustomerDefaultEmailLine(item);
    const address = getCustomerDefaultAddressLine(item);

    return (
      <TouchableOpacity
        onPress={() => handleOpenCustomer(item)}
        className="bg-white border border-gray-200 rounded-2xl p-4 mb-3"
        activeOpacity={0.85}
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-lg font-bold text-gray-900">
              {item.name || "Unnamed Customer"}
            </Text>

            {phone ? (
              <View className="flex-row items-center mt-3">
                <Phone size={15} color="#6B7280" />
                <Text className="text-sm text-gray-700 ml-2 flex-1">{phone}</Text>
              </View>
            ) : null}

            {email ? (
              <View className="flex-row items-center mt-2">
                <Mail size={15} color="#6B7280" />
                <Text className="text-sm text-gray-700 ml-2 flex-1">{email}</Text>
              </View>
            ) : null}

            {address ? (
              <View className="flex-row items-start mt-2">
                <MapPin size={15} color="#6B7280" style={{ marginTop: 2 }} />
                <Text className="text-sm text-gray-700 ml-2 flex-1">{address}</Text>
              </View>
            ) : null}
          </View>

          <View className="pt-1">
            <ChevronRight size={18} color="#9CA3AF" />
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
            <Text className="text-3xl font-bold text-gray-900">Customers</Text>

            <TouchableOpacity
              onPress={handleCreateCustomer}
              className="bg-black px-4 py-2 rounded-xl flex-row items-center"
            >
              <Plus size={16} color="#FFFFFF" />
              <Text className="text-white font-semibold ml-2">New</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" />
          <Text className="text-gray-600 mt-3">Loading customers...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <View className="px-4 pt-3 pb-4 bg-white border-b border-gray-200">
        <View className="flex-row items-center justify-between mb-4">
          <View>
            <Text className="text-3xl font-bold text-gray-900">Customers</Text>
            <Text className="text-sm text-gray-500 mt-1">
              {filteredCustomers.length} shown
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleCreateCustomer}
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
            placeholder="Search customers"
            placeholderTextColor="#9CA3AF"
            className="flex-1 ml-2 text-base text-gray-900"
          />
        </View>
      </View>

      <FlatList
        data={filteredCustomers}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderCustomer}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: 120,
          flexGrow: filteredCustomers.length === 0 ? 1 : 0,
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