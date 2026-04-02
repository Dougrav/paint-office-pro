import React from "react";
import { View, Text, ScrollView, Dimensions, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Activity, TrendingUp, HardDrive, Users, AlertTriangle, Calendar, ChevronRight, ArrowUpRight } from "lucide-react-native";

const { width } = Dimensions.get("window");

type Metric = {
  id: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
  icon: React.ElementType;
  colorClass: string;
  trend: number; // percentage change
};

type DailyUsage = {
  day: string;
  value: number;
};

type TopConsumer = {
  id: string;
  name: string;
  type: "User" | "Endpoint";
  value: number;
  unit: string;
};

// Mock Data
const metricsData: Metric[] = [
  {
    id: "1",
    label: "API Requests",
    used: 84500,
    limit: 100000,
    unit: "calls",
    icon: Activity,
    colorClass: "bg-indigo-500",
    trend: 12.5,
  },
  {
    id: "2",
    label: "Storage Used",
    used: 45.2,
    limit: 100,
    unit: "GB",
    icon: HardDrive,
    colorClass: "bg-emerald-500",
    trend: 5.2,
  },
  {
    id: "3",
    label: "Bandwidth",
    used: 120,
    limit: 500,
    unit: "GB",
    icon: TrendingUp,
    colorClass: "bg-blue-500",
    trend: -2.1,
  },
];

const weeklyUsage: DailyUsage[] = [
  { day: "Mon", value: 65 },
  { day: "Tue", value: 80 },
  { day: "Wed", value: 45 },
  { day: "Thu", value: 90 },
  { day: "Fri", value: 75 },
  { day: "Sat", value: 30 },
  { day: "Sun", value: 40 },
];

const topConsumers: TopConsumer[] = [
  { id: "1", name: "John Doe (Admin)", type: "User", value: 15400, unit: "calls" },
  { id: "2", name: "GET /api/invoices", type: "Endpoint", value: 12300, unit: "calls" },
  { id: "3", name: "Jane Smith", type: "User", value: 8900, unit: "calls" },
];

const MetricCard: React.FC<{ item: Metric }> = ({ item }) => {
  const percentage = Math.min((item.used / item.limit) * 100, 100);
  const Icon = item.icon;
  const isTrendUp = item.trend > 0;

  return (
    <View className="bg-card rounded-2xl p-5 border border-border shadow-sm">
      <View className="flex-row justify-between items-start mb-4">
        <View className={`w-10 h-10 rounded-xl ${item.colorClass} bg-opacity-10 flex items-center justify-center`}>
          <Icon size={20} className={item.colorClass.replace('bg-', 'text-')} />
        </View>
        <View className={`flex-row items-center gap-1 px-2 py-1 rounded-full ${isTrendUp ? 'bg-red-50' : 'bg-green-50'}`}>
          <ArrowUpRight size={12} className={isTrendUp ? 'text-red-500' : 'text-green-500'} style={{ transform: [{ rotate: isTrendUp ? '0deg' : '180deg' }] }} />
          <Text className={`text-xs font-semibold ${isTrendUp ? 'text-red-500' : 'text-green-500'}`}>
            {Math.abs(item.trend)}%
          </Text>
        </View>
      </View>
      
      <Text className="text-3xl font-bold text-foreground mb-1">
        {item.unit === 'GB' ? item.used.toFixed(1) : item.used.toLocaleString()} <Text className="text-sm font-normal text-muted-foreground">/ {item.limit} {item.unit}</Text>
      </Text>
      
      <Text className="text-sm text-muted-foreground mb-3">{item.label}</Text>
      
      {/* Progress Bar */}
      <View className="w-full h-2 bg-muted rounded-full overflow-hidden">
        <View 
          className={`h-full rounded-full ${item.colorClass}`} 
          style={{ width: `${percentage}%` }}
        />
      </View>
      {percentage > 85 && (
        <View className="flex-row items-center gap-1 mt-2">
          <AlertTriangle size={12} className="text-orange-500" />
          <Text className="text-xs text-orange-500 font-medium">Approaching limit</Text>
        </View>
      )}
    </View>
  );
};

const UsageBarChart: React.FC<{ data: DailyUsage[] }> = ({ data }) => {
  const maxValue = Math.max(...data.map(d => d.value));

  return (
    <View className="flex-row items-end justify-between h-32 mt-4">
      {data.map((item, index) => {
        const heightPercentage = (item.value / maxValue) * 100;
        return (
          <View key={index} className="flex-1 items-center mx-1">
            <View 
              className="w-full bg-primary rounded-t-sm opacity-80"
              style={{ height: `${heightPercentage}%` }}
            />
            <Text className="text-xs text-muted-foreground mt-2">{item.day}</Text>
          </View>
        );
      })}
    </View>
  );
};

const ConsumerRow: React.FC<{ item: TopConsumer }> = ({ item }) => (
  <View className="flex-row items-center justify-between py-3 border-b border-border last:border-0">
    <View className="flex-1">
      <Text className="text-sm font-semibold text-foreground">{item.name}</Text>
      <Text className="text-xs text-muted-foreground">{item.type}</Text>
    </View>
    <View className="flex-row items-center gap-2">
      <Text className="text-sm font-bold text-foreground">{item.value.toLocaleString()}</Text>
      <ChevronRight size={16} className="text-muted-foreground" />
    </View>
  </View>
);

export default function UsageMetricsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-6 pt-4 pb-2">
        <View className="flex-row justify-between items-center mb-4">
          <View>
            <Text className="text-2xl font-bold text-foreground">Usage Metrics</Text>
            <Text className="text-sm text-muted-foreground">Monitor your resource consumption</Text>
          </View>
          <TouchableOpacity className="bg-secondary px-3 py-1.5 rounded-lg flex-row items-center gap-2">
            <Calendar size={16} className="text-secondary-foreground" />
            <Text className="text-sm font-medium text-secondary-foreground">Last 30 Days</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView 
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 128, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Metrics Grid */}
        <View className="gap-4">
          {metricsData.map((metric) => (
            <MetricCard key={metric.id} item={metric} />
          ))}
        </View>

        {/* Usage Chart Section */}
        <View className="bg-card rounded-2xl p-5 border border-border shadow-sm">
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-lg font-bold text-foreground">API Usage Trend</Text>
            <TouchableOpacity>
              <Text className="text-sm text-primary font-medium">View Report</Text>
            </TouchableOpacity>
          </View>
          <Text className="text-sm text-muted-foreground mb-4">Requests per day (Last 7 Days)</Text>
          <UsageBarChart data={weeklyUsage} />
        </View>

        {/* Top Consumers */}
        <View className="bg-card rounded-2xl p-5 border border-border shadow-sm">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-lg font-bold text-foreground">Top Consumers</Text>
            <TouchableOpacity>
              <Text className="text-sm text-primary font-medium">See All</Text>
            </TouchableOpacity>
          </View>
          
          <View className="bg-muted/50 rounded-xl p-3 mb-4">
            <View className="flex-row items-center gap-3">
              <View className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
                <Users size={18} className="text-primary-foreground" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-semibold text-foreground">Active Users</Text>
                <Text className="text-xs text-muted-foreground">Currently online</Text>
              </View>
              <Text className="text-xl font-bold text-foreground">12</Text>
            </View>
          </View>

          <View>
            {topConsumers.map((consumer) => (
              <ConsumerRow key={consumer.id} item={consumer} />
            ))}
          </View>
        </View>

        {/* Alerts / Recommendations */}
        <View className="bg-orange-50 dark:bg-orange-950/20 rounded-2xl p-5 border border-orange-200 dark:border-orange-900">
          <View className="flex-row gap-3">
            <AlertTriangle size={20} className="text-orange-500 mt-0.5" />
            <View className="flex-1">
              <Text className="text-sm font-bold text-orange-800 dark:text-orange-400 mb-1">High Usage Alert</Text>
              <Text className="text-xs text-orange-700 dark:text-orange-500 leading-relaxed">
                Your API usage has increased by 15% this week. Consider reviewing your integration logs to optimize performance.
              </Text>
            </View>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}