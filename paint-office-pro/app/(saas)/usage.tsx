import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
} from "react-native";
import { Feather } from "@expo/vector-icons";

const { width } = Dimensions.get("window");

type MetricCardProps = {
  title: string;
  value: string;
  icon: keyof typeof Feather.glyphMap;
  color: string;
  trend?: string;
};

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  icon,
  color,
  trend,
}) => (
  <View style={[styles.metricCard, { borderLeftColor: color }]}>
    <View style={styles.metricHeader}>
      <View style={[styles.iconContainer, { backgroundColor: `${color}15` }]}>
        <Feather name={icon} size={20} color={color} />
      </View>
      {trend && (
        <View style={styles.trendBadge}>
          <Text style={styles.trendText}>{trend}</Text>
        </View>
      )}
    </View>
    <Text style={styles.metricValue}>{value}</Text>
    <Text style={styles.metricTitle}>{title}</Text>
  </View>
);

type BarData = {
  month: string;
  value: number;
  percentage: number;
};

const UsageBarChart: React.FC<{ data: BarData[] }> = ({ data }) => {
  const maxValue = Math.max(...data.map((d) => d.value));

  return (
    <View style={styles.chartContainer}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>API Calls (Last 6 Months)</Text>
        <Feather name="bar-chart-2" size={20} color="#64748B" />
      </View>
      <View style={styles.chartBody}>
        {data.map((item, index) => (
          <View key={index} style={styles.barGroup}>
            <View style={styles.barWrapper}>
              <View
                style={[
                  styles.bar,
                  {
                    height: `${(item.value / maxValue) * 100}%`,
                    backgroundColor: "#4F46E5",
                  },
                ]}
              />
            </View>
            <Text style={styles.barLabel}>{item.month}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

type TopConsumerProps = {
  rank: number;
  name: string;
  usage: string;
  percentage: number;
};

const TopConsumer: React.FC<TopConsumerProps> = ({
  rank,
  name,
  usage,
  percentage,
}) => (
  <View style={styles.consumerItem}>
    <View style={styles.consumerRank}>
      <Text style={styles.rankText}>{rank}</Text>
    </View>
    <View style={styles.consumerInfo}>
      <Text style={styles.consumerName}>{name}</Text>
      <View style={styles.progressBar}>
        <View
          style={[styles.progressFill, { width: `${percentage}%` }]}
        />
      </View>
    </View>
    <Text style={styles.consumerUsage}>{usage}</Text>
  </View>
);

export default function UsageScreen() {
  // Mock Data
  const metrics = [
    {
      title: "Total API Calls",
      value: "2.4M",
      icon: "activity",
      color: "#4F46E5",
      trend: "+12%",
    },
    {
      title: "Storage Used",
      value: "845 GB",
      icon: "hard-drive",
      color: "#10B981",
      trend: "+5%",
    },
    {
      title: "Active Users",
      value: "1,240",
      icon: "users",
      color: "#F59E0B",
      trend: "+24",
    },
    {
      title: "Est. Revenue",
      value: "$42.5k",
      icon: "dollar-sign",
      color: "#EC4899",
      trend: "+8%",
    },
  ];

  const chartData: BarData[] = [
    { month: "Jan", value: 120000, percentage: 40 },
    { month: "Feb", value: 150000, percentage: 50 },
    { month: "Mar", value: 180000, percentage: 60 },
    { month: "Apr", value: 140000, percentage: 47 },
    { month: "May", value: 210000, percentage: 70 },
    { month: "Jun", value: 300000, percentage: 100 },
  ];

  const topConsumers = [
    { rank: 1, name: "Acme Construction", usage: "450k calls", percentage: 100 },
    { rank: 2, name: "BuildRight Inc.", usage: "320k calls", percentage: 71 },
    { rank: 3, name: "Skyline Builders", usage: "210k calls", percentage: 47 },
    { rank: 4, name: "Prime Contractors", usage: "150k calls", percentage: 33 },
    { rank: 5, name: "Urban Developments", usage: "90k calls", percentage: 20 },
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Metrics Grid */}
        <View style={styles.metricsGrid}>
          {metrics.map((metric, index) => (
            <MetricCard key={index} {...metric} />
          ))}
        </View>

        {/* Chart Section */}
        <UsageBarChart data={chartData} />

        {/* Top Consumers Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Top Consumers</Text>
          <View style={styles.consumersList}>
            {topConsumers.map((consumer) => (
              <TopConsumer key={consumer.rank} {...consumer} />
            ))}
          </View>
        </View>

        {/* Storage Breakdown */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Storage Breakdown</Text>
          <View style={styles.storageCard}>
            <View style={styles.storageRow}>
              <View style={styles.storageDot} />
              <Text style={styles.storageLabel}>Documents & PDFs</Text>
              <Text style={styles.storageValue}>65%</Text>
            </View>
            <View style={styles.storageBar}>
              <View style={[styles.storageFill, { width: "65%", backgroundColor: "#4F46E5" }]} />
            </View>

            <View style={styles.storageRow}>
              <View style={[styles.storageDot, { backgroundColor: "#10B981" }]} />
              <Text style={styles.storageLabel}>Images & Photos</Text>
              <Text style={styles.storageValue}>25%</Text>
            </View>
            <View style={styles.storageBar}>
              <View style={[styles.storageFill, { width: "25%", backgroundColor: "#10B981" }]} />
            </View>

            <View style={styles.storageRow}>
              <View style={[styles.storageDot, { backgroundColor: "#F59E0B" }]} />
              <Text style={styles.storageLabel}>Database Backups</Text>
              <Text style={styles.storageValue}>10%</Text>
            </View>
            <View style={styles.storageBar}>
              <View style={[styles.storageFill, { width: "10%", backgroundColor: "#F59E0B" }]} />
            </View>
          </View>
        </View>
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 24,
    marginHorizontal: -6,
  },
  metricCard: {
    width: (width - 32 - 24) / 2,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 6,
    marginBottom: 12,
    borderLeftWidth: 4,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  metricHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  trendBadge: {
    backgroundColor: "#ECFDF5",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  trendText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#10B981",
  },
  metricValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  metricTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    textTransform: "uppercase",
  },
  chartContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  chartBody: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 120,
    paddingHorizontal: 4,
  },
  barGroup: {
    flex: 1,
    alignItems: "center",
    height: "100%",
    justifyContent: "flex-end",
  },
  barWrapper: {
    height: "100%",
    width: 12,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  bar: {
    width: "100%",
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#64748B",
    marginTop: 8,
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 16,
  },
  consumersList: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 4,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  consumerItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  consumerRank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  rankText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#475569",
  },
  consumerInfo: {
    flex: 1,
    marginRight: 12,
  },
  consumerName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0F172A",
    marginBottom: 6,
  },
  progressBar: {
    height: 6,
    backgroundColor: "#F1F5F9",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#4F46E5",
    borderRadius: 3,
  },
  consumerUsage: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
  },
  storageCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    gap: 16,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  storageRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  storageDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#4F46E5",
    marginRight: 12,
  },
  storageLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: "#334155",
  },
  storageValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  storageBar: {
    height: 8,
    backgroundColor: "#F1F5F9",
    borderRadius: 4,
    overflow: "hidden",
    marginLeft: 20,
  },
  storageFill: {
    height: "100%",
    borderRadius: 4,
  },
});