import React, { useCallback, useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import {
  Feather,
  MaterialIcons,
  Ionicons,
  FontAwesome5,
  AntDesign,
} from "@expo/vector-icons";
import { useAuthContext } from "@/contexts/AuthContext";

type DashboardCounts = {
  estimatesPending: number;
  estimatesApproved: number;
  workOrdersUnscheduled: number;
  workOrdersScheduled: number;
  invoicesDue: number;
  customers: number;
  employees: number;
  subcontractors: number;
  monthlyRevenue: number;
  jobsToday: number;
};

type CompanyBranding = {
  id?: string;
  companyId?: string;
  companyName: string;
  ownerName?: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  primaryColor: string;
  accentColor: string;
  logoText: string;
  logoUri?: string;
};

type DashboardTileProps = {
  title: string;
  subtitle?: string;
  value?: string | number;
  badge?: number;
  icon: React.ReactNode;
  onPress: () => void;
};

type DashboardTileConfig = {
  key: string;
  title: string;
  subtitle?: string;
  value?: string | number;
  badge?: number;
  icon: React.ReactNode;
  onPress: () => void;
  visible: boolean;
};

type ManagementCardConfig = {
  key: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  onPress: () => void;
  visible: boolean;
};

type QuickActionConfig = {
  key: string;
  title: string;
  icon: React.ReactNode;
  onPress: () => void;
  visible: boolean;
};

const DEFAULT_COUNTS: DashboardCounts = {
  estimatesPending: 0,
  estimatesApproved: 0,
  workOrdersUnscheduled: 0,
  workOrdersScheduled: 0,
  invoicesDue: 0,
  customers: 0,
  employees: 0,
  subcontractors: 0,
  monthlyRevenue: 0,
  jobsToday: 0,
};

const DEFAULT_BRANDING: CompanyBranding = {
  companyName: "Paint Office Pro",
  primaryColor: "#0F172A",
  accentColor: "#16A34A",
  logoText: "PO",
  logoUri: "",
};

function asArray(value: any): any[] {
  return Array.isArray(value) ? value : [];
}

function asNumber(value: any): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function normalizeStatus(value: any): string {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function normalizeDate(value: any): string {
  return String(value ?? "").trim();
}

function isSameDay(dateA: Date, dateB: Date) {
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

function isThisMonth(date: Date, now = new Date()) {
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth()
  );
}

function tryParseDate(value: any): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getCompanyIdFromItem(item: any): string {
  return String(
    item?.company_id ??
      item?.companyId ??
      item?.company ??
      item?.ownerCompanyId ??
      ""
  ).trim();
}

async function readJsonFromKeys(keys: string[]) {
  for (const key of keys) {
    try {
      const raw = await AsyncStorage.getItem(key);
      if (!raw) continue;
      return JSON.parse(raw);
    } catch {
      // ignore invalid JSON / missing keys
    }
  }
  return null;
}

function formatCurrency(amount: number) {
  return `$${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getInitials(companyName: string) {
  const words = String(companyName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "PO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  return words
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function buildBrandingFromSource(source: any): CompanyBranding {
  if (!source || typeof source !== "object") return DEFAULT_BRANDING;

  const companyName =
    String(
      source.companyName ||
        source.name ||
        source.businessName ||
        source.company_name ||
        source.brandName ||
        DEFAULT_BRANDING.companyName
    ).trim() || DEFAULT_BRANDING.companyName;

  const primaryColor =
    String(
      source.primaryColor ||
        source.brandPrimaryColor ||
        source.themeColor ||
        source.color ||
        DEFAULT_BRANDING.primaryColor
    ).trim() || DEFAULT_BRANDING.primaryColor;

  const accentColor =
    String(
      source.accentColor ||
        source.brandAccentColor ||
        source.highlightColor ||
        DEFAULT_BRANDING.accentColor
    ).trim() || DEFAULT_BRANDING.accentColor;

  const logoText =
    String(source.logoText || "").trim() || getInitials(companyName);

  const logoUri = String(
    source.logoUri || source.logoURL || source.logo || ""
  ).trim();

  return {
    id: String(source.id || "").trim(),
    companyId: String(source.companyId || source.company_id || "").trim(),
    companyName,
    ownerName: String(source.ownerName || "").trim(),
    email: String(source.email || "").trim(),
    phone: String(source.phone || "").trim(),
    website: String(source.website || "").trim(),
    address: String(source.address || "").trim(),
    city: String(source.city || "").trim(),
    state: String(source.state || "").trim(),
    zip: String(source.zip || "").trim(),
    primaryColor,
    accentColor,
    logoText,
    logoUri,
  };
}

function DashboardTile({
  title,
  subtitle,
  value,
  badge,
  icon,
  onPress,
}: DashboardTileProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={styles.tile}
    >
      <View style={styles.tileHeader}>
        <View style={styles.tileIconWrap}>{icon}</View>
        {typeof badge === "number" && badge > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>

      {value !== undefined ? (
        <Text style={styles.tileValue}>{value}</Text>
      ) : null}

      <Text style={styles.tileTitle}>{title}</Text>

      {subtitle ? <Text style={styles.tileSubtitle}>{subtitle}</Text> : null}
    </TouchableOpacity>
  );
}

export default function HomeDashboardScreen() {
  const router = useRouter();
  const { user, company, role, permissions, signOut } = useAuthContext();

  const [counts, setCounts] = useState<DashboardCounts>(DEFAULT_COUNTS);
  const [branding, setBranding] = useState<CompanyBranding>(DEFAULT_BRANDING);
  const [refreshing, setRefreshing] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [locationTracking, setLocationTracking] = useState(true);

  const loadDashboard = useCallback(async () => {
    setRefreshing(true);

    try {
      const [
        currentCompanyIdRaw,
        estimatesRaw,
        workOrdersRaw,
        invoicesRaw,
        customersRaw,
        employeesRaw,
        subcontractorsRaw,
        brandingSource,
      ] = await Promise.all([
        AsyncStorage.getItem("@current_company_id"),
        readJsonFromKeys(["@app_estimates", "@estimates", "@paint_estimates"]),
        readJsonFromKeys(["@app_workorders", "@workorders", "@app_work_orders"]),
        readJsonFromKeys(["@app_invoices", "@invoices", "@paint_invoices"]),
        readJsonFromKeys(["@app_customers", "@customers", "@paint_customers"]),
        readJsonFromKeys(["@app_employees", "@employees"]),
        readJsonFromKeys(["@app_subcontractors", "@subcontractors"]),
        readJsonFromKeys([
          "@owner_company",
          "@company_branding",
          "@app_company",
          "@company_profile",
          "@branding_settings",
        ]),
      ]);

      const sessionCompanyId = String(company?.id ?? "").trim();
      const storedCompanyId = String(currentCompanyIdRaw ?? "").trim();
      const activeCompanyId = sessionCompanyId || storedCompanyId;

      const filterByCompany = (items: any[]) => {
        if (!activeCompanyId) return items;
        return items.filter((item) => {
          const itemCompanyId = getCompanyIdFromItem(item);
          return !itemCompanyId || itemCompanyId === activeCompanyId;
        });
      };

      const estimates = filterByCompany(asArray(estimatesRaw));
      const workOrders = filterByCompany(asArray(workOrdersRaw));
      const invoices = filterByCompany(asArray(invoicesRaw));
      const customers = filterByCompany(asArray(customersRaw));
      const employees = filterByCompany(asArray(employeesRaw));
      const subcontractors = filterByCompany(asArray(subcontractorsRaw));

      const now = new Date();

      let estimatesPending = 0;
      let estimatesApproved = 0;

      estimates.forEach((estimate) => {
        const status = normalizeStatus(
          estimate?.status ?? estimate?.estimate_status ?? estimate?.stage
        );

        if (
          [
            "draft",
            "pending",
            "sent",
            "open",
            "awaiting approval",
            "awaiting_approval",
          ].includes(status)
        ) {
          estimatesPending += 1;
        }

        if (["approved", "accepted", "won", "converted"].includes(status)) {
          estimatesApproved += 1;
        }
      });

      let workOrdersUnscheduled = 0;
      let workOrdersScheduled = 0;
      let jobsToday = 0;

      workOrders.forEach((workOrder) => {
        const scheduleDate =
          normalizeDate(
            workOrder?.scheduledDate ??
              workOrder?.scheduleDate ??
              workOrder?.startDate ??
              workOrder?.jobDate
          ) || "";

        const isScheduled = Boolean(scheduleDate);

        if (isScheduled) {
          workOrdersScheduled += 1;
          const parsedDate = tryParseDate(scheduleDate);
          if (parsedDate && isSameDay(parsedDate, now)) {
            jobsToday += 1;
          }
        } else {
          workOrdersUnscheduled += 1;
        }
      });

      let invoicesDue = 0;
      let monthlyRevenue = 0;

      invoices.forEach((invoice) => {
        const status = normalizeStatus(invoice?.status ?? invoice?.invoice_status);
        const total =
          asNumber(invoice?.balanceDue) ||
          asNumber(invoice?.balance) ||
          asNumber(invoice?.total) ||
          asNumber(invoice?.amount) ||
          0;

        const createdDate =
          tryParseDate(
            invoice?.created_at ??
              invoice?.createdAt ??
              invoice?.invoiceDate ??
              invoice?.date
          ) || null;

        if (
          ["sent", "due", "unpaid", "partial", "partially_paid", "open"].includes(
            status
          )
        ) {
          invoicesDue += 1;
        }

        if (createdDate && isThisMonth(createdDate, now)) {
          monthlyRevenue += total;
        }
      });

      setCounts({
        estimatesPending,
        estimatesApproved,
        workOrdersUnscheduled,
        workOrdersScheduled,
        invoicesDue,
        customers: customers.length,
        employees: employees.length,
        subcontractors: subcontractors.length,
        monthlyRevenue,
        jobsToday,
      });

      const builtBranding = buildBrandingFromSource(brandingSource);
      setBranding({
        ...builtBranding,
        companyName:
          company?.companyName ||
          builtBranding.companyName ||
          DEFAULT_BRANDING.companyName,
      });
    } catch (error) {
      console.error("Error loading dashboard:", error);
      setCounts(DEFAULT_COUNTS);
      setBranding({
        ...DEFAULT_BRANDING,
        companyName:
          company?.companyName || DEFAULT_BRANDING.companyName,
      });
    } finally {
      setRefreshing(false);
    }
  }, [company?.companyName, company?.id]);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const initials = useMemo(() => {
    return branding.logoText || getInitials(branding.companyName);
  }, [branding.companyName, branding.logoText]);

  const displayName = useMemo(() => {
    return user?.fullName || user?.name || "User";
  }, [user?.fullName, user?.name]);

  const roleLabel = useMemo(() => {
    switch (role) {
      case "owner":
        return "Owner Workspace";
      case "office":
        return "Office Workspace";
      case "estimator":
        return "Estimator Workspace";
      case "employee":
        return "Employee Workspace";
      case "subcontractor":
        return "Subcontractor Workspace";
      default:
        return "Workspace";
    }
  }, [role]);

  const greetingTitle = useMemo(() => {
    if (role === "owner" || role === "office" || role === "estimator") {
      return `Hi, ${branding.companyName}!`;
    }
    return `Hi, ${displayName}!`;
  }, [role, branding.companyName, displayName]);

  const greetingSubtitle = useMemo(() => {
    switch (role) {
      case "owner":
        return "Here’s what needs attention across your company";
      case "office":
        return "Here’s what needs attention in the office today";
      case "estimator":
        return "Here’s what needs attention in estimating today";
      case "employee":
        return "Here’s what needs attention in your field work today";
      case "subcontractor":
        return "Here’s what needs attention in your assigned jobs today";
      default:
        return "Here’s what needs attention today";
    }
  }, [role]);

  const renderLogo = () => {
    if (branding.logoUri) {
      return <Image source={{ uri: branding.logoUri }} style={styles.logoImage} />;
    }

    return (
      <Text style={[styles.logoText, { color: branding.accentColor }]}>
        {initials}
      </Text>
    );
  };

  const canSeeCustomers =
    permissions.canViewCustomers || permissions.canEditCustomers;
  const canSeeEstimates =
    permissions.canCreateEstimates || permissions.canEditEstimates;
  const canSeeSchedule =
    permissions.canViewSchedule || permissions.canScheduleWorkOrders;
  const canSeeWorkOrders =
    permissions.canViewWorkOrders ||
    permissions.canEditWorkOrders ||
    permissions.canStartEndJobs ||
    permissions.canCompleteWorkOrders;
  const canSeeInvoices =
    permissions.canViewInvoices ||
    permissions.canCreateInvoices ||
    permissions.canRecordPayments;
  const canSeeEmployees = permissions.canManageEmployees || role === "owner";
  const canSeeSubcontractors =
    permissions.canManageSubcontractors || role === "owner";
  const canSeePricing = permissions.canManageCompanySettings || role === "owner";
  const canSeeReports = role === "owner" || role === "office";
  const canSeeCompanySettings =
    permissions.canManageCompanySettings || role === "owner";

  const dashboardTiles: DashboardTileConfig[] = [
    {
      key: "estimates",
      title: "Estimates",
      subtitle: "Pending approval",
      value: counts.estimatesPending,
      badge: counts.estimatesPending > 0 ? counts.estimatesPending : undefined,
      icon: <Feather name="file-text" size={22} color="#0F172A" />,
      onPress: () => router.push("/estimates"),
      visible: canSeeEstimates,
    },
    {
      key: "work-orders",
      title: "Work Orders",
      subtitle: "Not scheduled",
      value: counts.workOrdersUnscheduled,
      badge:
        counts.workOrdersUnscheduled > 0
          ? counts.workOrdersUnscheduled
          : undefined,
      icon: <Feather name="clipboard" size={22} color="#0F172A" />,
      onPress: () => router.push("/work-orders"),
      visible: canSeeWorkOrders,
    },
    {
      key: "schedule",
      title: "Schedule",
      subtitle: "Week and month view",
      value: counts.workOrdersScheduled,
      icon: <Feather name="calendar" size={22} color="#0F172A" />,
      onPress: () => router.push("/schedule"),
      visible: canSeeSchedule,
    },
    {
      key: "customers",
      title: "Customers",
      subtitle: "Active customer records",
      value: counts.customers,
      icon: <Feather name="users" size={22} color="#0F172A" />,
      onPress: () => router.push("/customers"),
      visible: canSeeCustomers,
    },
    {
      key: "invoices",
      title: "Invoices Due",
      subtitle: "Open or unpaid",
      value: counts.invoicesDue,
      badge: counts.invoicesDue > 0 ? counts.invoicesDue : undefined,
      icon: <Feather name="credit-card" size={22} color="#0F172A" />,
      onPress: () => router.push("/invoices"),
      visible: canSeeInvoices,
    },
    {
      key: "approved-estimates",
      title: "Approved Estimates",
      subtitle: "Ready to convert",
      value: counts.estimatesApproved,
      icon: <Feather name="check-circle" size={22} color="#0F172A" />,
      onPress: () => router.push("/estimates"),
      visible: canSeeEstimates,
    },
    {
      key: "employees",
      title: "Employees",
      subtitle: "Team members",
      value: counts.employees,
      icon: <Feather name="user-check" size={22} color="#0F172A" />,
      onPress: () => router.push("/employees"),
      visible: canSeeEmployees,
    },
    {
      key: "subcontractors",
      title: "Subcontractors",
      subtitle: "Vendor crew records",
      value: counts.subcontractors,
      icon: <FontAwesome5 name="hard-hat" size={20} color="#0F172A" />,
      onPress: () => router.push("/subcontractors"),
      visible: canSeeSubcontractors,
    },
  ];

  const visibleTiles = dashboardTiles.filter((item) => item.visible);

  const managementCards: ManagementCardConfig[] = [
    {
      key: "pricing",
      title: "Pricing Settings",
      subtitle: "Adjust estimating defaults and pricing",
      icon: <Feather name="sliders" size={20} color="#0F172A" />,
      onPress: () => router.push("/estimating-settings"),
      visible: canSeePricing,
    },
    {
      key: "reports",
      title: "Reports",
      subtitle: "Review production and financial activity",
      icon: <Feather name="bar-chart-2" size={20} color="#0F172A" />,
      onPress: () => router.push("/reports"),
      visible: canSeeReports,
    },
  ];

  const visibleManagementCards = managementCards.filter((item) => item.visible);

  const quickActions: QuickActionConfig[] = [
    {
      key: "estimate",
      title: "Add Estimate",
      icon: <Feather name="file-plus" size={20} color="#0F172A" />,
      onPress: () => router.push("/estimate-builder"),
      visible: permissions.canCreateEstimates,
    },
    {
      key: "work-order",
      title: "Add Work Order",
      icon: <Feather name="clipboard" size={20} color="#0F172A" />,
      onPress: () => router.push("/work-order-create"),
      visible: permissions.canEditWorkOrders || permissions.canAssignWorkOrders,
    },
    {
      key: "invoice",
      title: "Add Invoice",
      icon: <Feather name="credit-card" size={20} color="#0F172A" />,
      onPress: () => router.push("/invoices/create"),
      visible: permissions.canCreateInvoices,
    },
    {
      key: "customer",
      title: "Add Customer",
      icon: <Feather name="user-plus" size={20} color="#0F172A" />,
      onPress: () => router.push("/customers/create"),
      visible: permissions.canEditCustomers,
    },
    {
      key: "employee",
      title: "Add Employee",
      icon: <Feather name="users" size={20} color="#0F172A" />,
      onPress: () => router.push("/employees/create"),
      visible: canSeeEmployees,
    },
    {
      key: "subcontractor",
      title: "Add Subcontractor",
      icon: <FontAwesome5 name="hard-hat" size={18} color="#0F172A" />,
      onPress: () => router.push("/subcontractors/create"),
      visible: canSeeSubcontractors,
    },
  ];

  const visibleQuickActions = quickActions.filter((item) => item.visible);

  const handleLogout = async () => {
    try {
      setMenuVisible(false);
      await signOut();
      router.replace("/(auth)/login" as any);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={branding.primaryColor} />

      <View style={[styles.topBand, { backgroundColor: branding.primaryColor }]} />

      <View style={styles.headerShell}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setMenuVisible(true)}
            style={styles.headerIconButton}
          >
            <Feather name="menu" size={24} color="#0F172A" />
          </TouchableOpacity>

          <View style={styles.headerRightSpacer} />
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadDashboard} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroLogoRow}>
            <View
              style={[
                styles.logoCircle,
                { backgroundColor: `${branding.accentColor}15` },
              ]}
            >
              {renderLogo()}
            </View>

            <View style={styles.heroTextWrap}>
              <Text style={styles.greeting}>{greetingTitle}</Text>
              <Text style={styles.greetingSub}>{greetingSubtitle}</Text>
            </View>
          </View>

          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>
                {role === "employee" || role === "subcontractor"
                  ? "Assigned Jobs Today"
                  : "Revenue This Month"}
              </Text>
              <Text style={styles.kpiValue}>
                {role === "employee" || role === "subcontractor"
                  ? counts.jobsToday
                  : formatCurrency(counts.monthlyRevenue)}
              </Text>
            </View>

            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>
                {role === "estimator" ? "Pending Estimates" : "Jobs Today"}
              </Text>
              <Text style={styles.kpiValue}>
                {role === "estimator" ? counts.estimatesPending : counts.jobsToday}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Operations</Text>
          <Text style={styles.sectionLink}>{roleLabel}</Text>
        </View>

        <View style={styles.grid}>
          {visibleTiles.length > 0 ? (
            visibleTiles.map((tile) => (
              <DashboardTile
                key={tile.key}
                title={tile.title}
                subtitle={tile.subtitle}
                value={tile.value}
                badge={tile.badge}
                icon={tile.icon}
                onPress={tile.onPress}
              />
            ))
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyCardTitle}>No dashboard items yet</Text>
              <Text style={styles.emptyCardText}>
                This role does not currently have any visible dashboard sections.
              </Text>
            </View>
          )}
        </View>

        {visibleManagementCards.length > 0 ? (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Management</Text>
            </View>

            <View style={styles.managementRow}>
              {visibleManagementCards.map((card) => (
                <TouchableOpacity
                  key={card.key}
                  activeOpacity={0.9}
                  style={styles.managementCard}
                  onPress={card.onPress}
                >
                  <View style={styles.managementIconWrap}>{card.icon}</View>
                  <View style={styles.managementTextWrap}>
                    <Text style={styles.managementTitle}>{card.title}</Text>
                    <Text style={styles.managementSubtitle}>{card.subtitle}</Text>
                  </View>
                  <Feather name="chevron-right" size={20} color="#94A3B8" />
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : null}

        <View style={{ height: 120 }} />
      </ScrollView>

      {visibleQuickActions.length > 0 ? (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setQuickAddVisible(true)}
          style={[styles.fab, { backgroundColor: branding.accentColor }]}
        >
          <AntDesign name="plus" size={28} color="#FFFFFF" />
        </TouchableOpacity>
      ) : null}

      <Modal
        visible={quickAddVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setQuickAddVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setQuickAddVisible(false)}
        >
          <Pressable style={styles.quickAddSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Quick Add</Text>
            <Text style={styles.sheetSubtitle}>Create from anywhere</Text>

            <View style={styles.quickGrid}>
              {visibleQuickActions.map((item) => (
                <TouchableOpacity
                  key={item.key}
                  style={styles.quickAction}
                  onPress={() => {
                    setQuickAddVisible(false);
                    item.onPress();
                  }}
                >
                  {item.icon}
                  <Text style={styles.quickActionText}>{item.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={menuVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuVisible(false)}
      >
        <View style={styles.drawerOverlay}>
          <Pressable
            style={styles.drawerBackdrop}
            onPress={() => setMenuVisible(false)}
          />

          <View style={styles.drawer}>
            <View style={styles.drawerTop}>
              <View
                style={[
                  styles.drawerLogoCircle,
                  { backgroundColor: `${branding.accentColor}18` },
                ]}
              >
                {branding.logoUri ? (
                  <Image
                    source={{ uri: branding.logoUri }}
                    style={styles.drawerLogoImage}
                  />
                ) : (
                  <Text
                    style={[styles.drawerLogoText, { color: branding.accentColor }]}
                  >
                    {initials}
                  </Text>
                )}
              </View>

              <View style={styles.drawerTitleWrap}>
                <Text style={styles.drawerCompanyName}>
                  {company?.companyName || branding.companyName}
                </Text>
                <Text style={styles.drawerVersion}>{roleLabel}</Text>
                <Text style={styles.drawerUserName}>{displayName}</Text>
              </View>
            </View>

            <Text style={styles.drawerSectionLabel}>Business</Text>

            {canSeeCompanySettings ? (
              <TouchableOpacity
                style={styles.drawerItem}
                onPress={() => {
                  setMenuVisible(false);
                  router.push("/owner/create");
                }}
              >
                <View style={styles.drawerItemLeft}>
                  <Ionicons name="business-outline" size={22} color="#475569" />
                  <Text style={styles.drawerItemText}>Company Settings</Text>
                </View>
                <Feather
                  name="chevron-right"
                  size={20}
                  color={branding.accentColor}
                />
              </TouchableOpacity>
            ) : null}

            {canSeePricing ? (
              <TouchableOpacity
                style={styles.drawerItem}
                onPress={() => {
                  setMenuVisible(false);
                  router.push("/estimating-settings");
                }}
              >
                <View style={styles.drawerItemLeft}>
                  <Feather name="sliders" size={22} color="#475569" />
                  <Text style={styles.drawerItemText}>Pricing</Text>
                </View>
                <Feather
                  name="chevron-right"
                  size={20}
                  color={branding.accentColor}
                />
              </TouchableOpacity>
            ) : null}

            <Text style={styles.drawerSectionLabel}>Account</Text>

            <View style={styles.drawerItem}>
              <View style={styles.drawerItemLeft}>
                <Feather name="user" size={22} color="#475569" />
                <Text style={styles.drawerItemText}>Role: {role || "User"}</Text>
              </View>
            </View>

            {(role === "employee" || role === "subcontractor") && (
              <View style={[styles.drawerItem, styles.drawerSwitchRow]}>
                <View style={styles.drawerItemLeft}>
                  <MaterialIcons name="location-on" size={22} color="#475569" />
                  <Text style={styles.drawerItemText}>Location Tracking</Text>
                </View>
                <Switch
                  value={locationTracking}
                  onValueChange={setLocationTracking}
                  trackColor={{ false: "#CBD5E1", true: branding.accentColor }}
                  thumbColor="#FFFFFF"
                />
              </View>
            )}

            <TouchableOpacity
              style={[styles.drawerItem, styles.logoutRow]}
              onPress={handleLogout}
            >
              <View style={styles.drawerItemLeft}>
                <Feather name="log-out" size={22} color="#DC2626" />
                <Text style={[styles.drawerItemText, { color: "#DC2626" }]}>
                  Logout
                </Text>
              </View>
              <Feather name="chevron-right" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  topBand: {
    height: 64,
    width: "100%",
  },
  headerShell: {
    marginTop: -20,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  headerRow: {
    height: 64,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: "#0F172A",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  headerIconButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  headerRightSpacer: {
    width: 42,
    height: 42,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  heroCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 18,
    marginTop: 6,
    marginBottom: 18,
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  heroLogoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  logoCircle: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
    overflow: "hidden",
  },
  logoImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  logoText: {
    fontSize: 20,
    fontWeight: "800",
  },
  heroTextWrap: {
    flex: 1,
  },
  greeting: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
    color: "#0F172A",
  },
  greetingSub: {
    marginTop: 4,
    fontSize: 14,
    color: "#64748B",
    fontWeight: "500",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  kpiValue: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
  },
  sectionHeaderRow: {
    marginBottom: 12,
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: "700",
    color: "#64748B",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  tile: {
    width: "48.2%",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 16,
    marginBottom: 14,
    minHeight: 156,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
    borderWidth: 1,
    borderColor: "#EEF2F7",
  },
  tileHeader: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tileIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
  },
  tileValue: {
    marginTop: 18,
    fontSize: 30,
    fontWeight: "800",
    color: "#0F172A",
  },
  tileTitle: {
    marginTop: 10,
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  tileSubtitle: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
    color: "#64748B",
    fontWeight: "500",
  },
  badge: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#DC2626",
    fontSize: 12,
    fontWeight: "800",
  },
  emptyCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#EEF2F7",
  },
  emptyCardTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  emptyCardText: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: "#64748B",
  },
  managementRow: {
    gap: 12,
  },
  managementCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: "#EEF2F7",
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  managementIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  managementTextWrap: {
    flex: 1,
  },
  managementTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  managementSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#64748B",
    fontWeight: "500",
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 64,
    height: 64,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000000",
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.35)",
    justifyContent: "flex-end",
  },
  quickAddSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: "#CBD5E1",
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "center",
  },
  sheetSubtitle: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    marginTop: 4,
    marginBottom: 18,
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  quickAction: {
    width: "48.2%",
    backgroundColor: "#F8FAFC",
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    minHeight: 92,
  },
  quickActionText: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(15, 23, 42, 0.25)",
  },
  drawerBackdrop: {
    flex: 0.12,
  },
  drawer: {
    flex: 0.88,
    backgroundColor: "#FFFFFF",
    paddingTop: 54,
    paddingHorizontal: 16,
  },
  drawerTop: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 22,
  },
  drawerLogoCircle: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
    overflow: "hidden",
  },
  drawerLogoImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  drawerLogoText: {
    fontSize: 22,
    fontWeight: "800",
  },
  drawerTitleWrap: {
    flex: 1,
  },
  drawerCompanyName: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    color: "#0F172A",
  },
  drawerVersion: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
  },
  drawerUserName: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
  },
  drawerSectionLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 8,
    marginBottom: 8,
  },
  drawerItem: {
    minHeight: 64,
    borderRadius: 18,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  drawerItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  drawerItemText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  drawerSwitchRow: {
    minHeight: 72,
  },
  logoutRow: {
    marginTop: 10,
  },
});