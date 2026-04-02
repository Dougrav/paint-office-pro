import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  ArrowLeft,
  Plus,
  X,
  Search,
  Check,
  Trash2,
  Save,
} from "lucide-react-native";

import {
  loadCustomers,
  saveCustomer,
  getCustomerDefaultPhoneLine,
  getCustomerDefaultEmailLine,
  getCustomerDefaultAddressLine,
  type Customer,
  type CustomerAddress,
  type CustomerEmail,
  type CustomerPhone,
} from "@/lib/customers";
import { saveEstimate, type LineItem } from "@/lib/estimates";
import {
  loadEstimatingSettings,
  getDefaultEstimatingSettings,
  type EstimatingSettings,
} from "@/lib/estimatingSettings";
import {
  loadCompanyBranding,
  type CompanyBranding,
} from "@/lib/company";

type EstimateMode = "package" | "custom";
type PackageType = "package1" | "package2" | "package3";

type Room = {
  id: string;
  name: string;
  length: string;
  width: string;
  height: string;
  swingDoors: string;
  bifoldDoors: string;
  pocketDoors: string;
  windows: string;
  includeDoors: boolean;
  includeWindows: boolean;
  includeBaseboards: boolean;
  includeCrownMolding: boolean;
  includeWindowCasings: boolean;
  includeDoorCasings: boolean;
  doors?: string;
};

const PACKAGE_LABELS: Record<PackageType, string> = {
  package1: "Package 1 - Walls Only",
  package2: "Package 2 - Walls + Ceiling",
  package3: "Package 3 - Walls & Ceiling + Options",
};

const BASEBOARD_WIDTH_FEET = 0.5;
const CROWN_WIDTH_FEET = 0.5;
const WINDOW_CASING_SQFT = 8;
const DOOR_CASING_SQFT = 10;

const defaultBranding: CompanyBranding = {
  company_id: "default-company",
  companyName: "Paint Office Pro",
  legalBusinessName: "",
  ownerName: "",
  email: "",
  phone: "",
  website: "",
  billingAddress1: "",
  billingAddress2: "",
  billingCity: "",
  billingState: "",
  billingZip: "",
  logoUri: "",
  primaryColor: "#2563EB",
  secondaryColor: "#0F172A",
  accentColor: "#E5E7EB",
  estimateNotes: "",
  invoiceNotes: "",
  paymentInstructions: "",
  created_at: "",
  updated_at: "",
};

const createId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const formatCurrency = (value: number): string => {
  const safe = Number.isFinite(value) ? value : 0;
  return `$${safe.toFixed(2)}`;
};

const parseNumber = (value: string): number => {
  if (!value) return 0;
  const parsed = Number(String(value).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

const createEmptyRoom = (): Room => ({
  id: createId(),
  name: "",
  length: "",
  width: "",
  height: "8",
  swingDoors: "1",
  bifoldDoors: "0",
  pocketDoors: "0",
  windows: "1",
  includeDoors: true,
  includeWindows: true,
  includeBaseboards: true,
  includeCrownMolding: false,
  includeWindowCasings: true,
  includeDoorCasings: true,
  doors: "1",
});

const createEmptyLineItem = (): LineItem => ({
  id: createId(),
  description: "",
  quantity: 1,
  price: 0,
  total: 0,
});

const roundUpToWholeGallon = (gallons: number): number => {
  if (!Number.isFinite(gallons) || gallons <= 0) return 0;
  return Math.ceil(gallons);
};

const roundUpToNextQuart = (gallons: number): number => {
  if (!Number.isFinite(gallons) || gallons <= 0) return 0;
  return Math.ceil(gallons * 4) / 4;
};

const formatPaintAmount = (
  valueInGallons: number,
  type: "gallon" | "quart"
): string => {
  if (!Number.isFinite(valueInGallons) || valueInGallons <= 0) {
    return type === "gallon" ? "0 gal" : "0 qt";
  }

  if (type === "gallon") {
    const rounded = roundUpToWholeGallon(valueInGallons);
    return `${rounded} gal`;
  }

  const rounded = roundUpToNextQuart(valueInGallons);
  const quarts = Math.round(rounded * 4);
  return quarts === 1 ? "1 qt" : `${quarts} qts`;
};

function getBrandValue(value?: string, fallback = "") {
  return String(value || fallback).trim();
}

function formatBrandAddress(branding: CompanyBranding) {
  const line1 = getBrandValue(branding.billingAddress1);
  const line2 = getBrandValue(branding.billingAddress2);
  const city = getBrandValue(branding.billingCity);
  const state = getBrandValue(branding.billingState);
  const zip = getBrandValue(branding.billingZip);

  const cityStateZip = [city, state, zip].filter(Boolean).join(" ").trim();

  return [line1, line2, cityStateZip].filter(Boolean).join("\n");
}

const calculateRoomMetrics = (
  room: Room,
  settings: EstimatingSettings
) => {
  const length = parseNumber(room.length);
  const width = parseNumber(room.width);
  const height = parseNumber(room.height);

  const swingDoors = parseNumber(room.swingDoors);
  const bifoldDoors = parseNumber(room.bifoldDoors);
  const pocketDoors = parseNumber(room.pocketDoors);
  const windows = parseNumber(room.windows);

  const totalDoors = swingDoors + bifoldDoors + pocketDoors;

  const perimeter = 2 * (length + width);
  const wallAreaRaw = perimeter * height;

  const totalDoorArea =
    swingDoors * settings.swing_door_deduction_sqft +
    bifoldDoors * settings.bifold_door_deduction_sqft +
    pocketDoors * settings.pocket_door_deduction_sqft;

  const totalWindowArea = windows * settings.window_deduction_sqft;
  const openingsDeduction = totalDoorArea + totalWindowArea;

  const wallArea = settings.deduct_openings_from_walls
    ? Math.max(0, wallAreaRaw - openingsDeduction)
    : Math.max(0, wallAreaRaw);

  const ceilingArea = Math.max(0, length * width);

  const baseboardLf = perimeter;
  const crownMoldingLf = perimeter;
  const windowCasingCount = windows;
  const doorCasingCount = totalDoors;

  const wallsPaintGallonsRaw =
    wallArea / Math.max(settings.wall_coverage_per_gallon || 1, 1);

  const ceilingsPaintGallonsRaw =
    ceilingArea / Math.max(settings.ceiling_coverage_per_gallon || 1, 1);

  const doorsPaintGallonsRaw =
    totalDoorArea / Math.max(settings.door_coverage_per_quart || 1, 1);

  const windowsPaintGallonsRaw =
    totalWindowArea / Math.max(settings.window_coverage_per_quart || 1, 1);

  const trimArea =
    baseboardLf * BASEBOARD_WIDTH_FEET +
    crownMoldingLf * CROWN_WIDTH_FEET +
    windowCasingCount * WINDOW_CASING_SQFT +
    doorCasingCount * DOOR_CASING_SQFT;

  const trimPaintGallonsRaw =
    trimArea / Math.max(settings.trim_coverage_per_quart || 1, 1);

  return {
    length,
    width,
    height,
    perimeter,
    wallArea,
    ceilingArea,
    swingDoors,
    bifoldDoors,
    pocketDoors,
    totalDoors,
    windows,
    totalDoorArea,
    totalWindowArea,
    baseboardLf,
    crownMoldingLf,
    windowCasingCount,
    doorCasingCount,
    wallsPaintGallonsRaw,
    ceilingsPaintGallonsRaw,
    doorsPaintGallonsRaw,
    windowsPaintGallonsRaw,
    trimPaintGallonsRaw,
    wallsPaintGallonsRounded: roundUpToWholeGallon(wallsPaintGallonsRaw),
    ceilingsPaintGallonsRounded: roundUpToWholeGallon(ceilingsPaintGallonsRaw),
    doorsPaintGallonsRounded: roundUpToNextQuart(doorsPaintGallonsRaw),
    windowsPaintGallonsRounded: roundUpToNextQuart(windowsPaintGallonsRaw),
    trimPaintGallonsRounded: roundUpToNextQuart(trimPaintGallonsRaw),
  };
};

const calculatePackageRoomPrice = (
  room: Room,
  pkg: PackageType,
  settings: EstimatingSettings
) => {
  const metrics = calculateRoomMetrics(room, settings);

  const wallsCost = metrics.wallArea * settings.wall_rate_per_sqft;
  const ceilingCost = metrics.ceilingArea * settings.ceiling_rate_per_sqft;

  const doorsLaborCost =
    metrics.swingDoors * settings.swing_door_rate_each +
    metrics.bifoldDoors * settings.bifold_door_rate_each +
    metrics.pocketDoors * settings.pocket_door_rate_each;

  const windowsLaborCost = metrics.windows * settings.window_rate_each;

  const baseboardsLaborCost = room.includeBaseboards
    ? metrics.baseboardLf * settings.baseboard_rate_per_lf
    : 0;

  const crownLaborCost = room.includeCrownMolding
    ? metrics.crownMoldingLf * settings.crown_molding_rate_per_lf
    : 0;

  const windowCasingsLaborCost = room.includeWindowCasings
    ? metrics.windowCasingCount * settings.window_casing_rate_each
    : 0;

  const doorCasingsLaborCost = room.includeDoorCasings
    ? metrics.doorCasingCount * settings.door_casing_rate_each
    : 0;

  const wallPaintCost =
    metrics.wallsPaintGallonsRounded * settings.wall_paint_cost_per_gallon;

  const ceilingPaintCost =
    metrics.ceilingsPaintGallonsRounded *
    settings.ceiling_paint_cost_per_gallon;

  const doorPaintQuarts = Math.round(metrics.doorsPaintGallonsRounded * 4);
  const windowPaintQuarts = Math.round(metrics.windowsPaintGallonsRounded * 4);
  const trimPaintQuarts = Math.round(metrics.trimPaintGallonsRounded * 4);

  const doorPaintCost =
    doorPaintQuarts * settings.door_paint_cost_per_quart;
  const windowPaintCost =
    windowPaintQuarts * settings.window_paint_cost_per_quart;
  const trimPaintCost =
    trimPaintQuarts * settings.trim_paint_cost_per_quart;

  if (pkg === "package1") {
    return wallsCost + wallPaintCost;
  }

  if (pkg === "package2") {
    return wallsCost + ceilingCost + wallPaintCost + ceilingPaintCost;
  }

  const package3OptionsCost =
    (room.includeDoors ? doorsLaborCost + doorPaintCost : 0) +
    (room.includeWindows ? windowsLaborCost + windowPaintCost : 0) +
    baseboardsLaborCost +
    crownLaborCost +
    windowCasingsLaborCost +
    doorCasingsLaborCost +
    trimPaintCost;

  return (
    wallsCost +
    ceilingCost +
    wallPaintCost +
    ceilingPaintCost +
    package3OptionsCost
  );
};

function buildCustomerPayload(newCustomer: {
  name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
}) {
  const trimmedName = newCustomer.name.trim();
  const trimmedEmail = newCustomer.email.trim();
  const trimmedPhone = newCustomer.phone.trim();
  const trimmedAddress = newCustomer.address.trim();
  const trimmedNotes = newCustomer.notes.trim();

  const phones: CustomerPhone[] = trimmedPhone
    ? [
        {
          id: `phone-${Date.now()}`,
          label: "cell",
          number: trimmedPhone,
          isDefault: true,
        },
      ]
    : [];

  const emails: CustomerEmail[] = trimmedEmail
    ? [
        {
          id: `email-${Date.now()}`,
          label: "personal",
          email: trimmedEmail,
          isDefault: true,
        },
      ]
    : [];

  const addresses: CustomerAddress[] = trimmedAddress
    ? [
        {
          id: `addr-billing-${Date.now()}`,
          label: "Billing",
          street1: trimmedAddress,
          street2: "",
          city: "",
          state: "",
          zip: "",
          notes: "",
          isDefault: true,
          type: "billing",
        },
        {
          id: `addr-service-${Date.now()}`,
          label: "Service Address 1",
          street1: trimmedAddress,
          street2: "",
          city: "",
          state: "",
          zip: "",
          notes: "",
          isDefault: true,
          type: "service",
        },
      ]
    : [];

  return {
    name: trimmedName,
    phone: trimmedPhone,
    email: trimmedEmail,
    address: trimmedAddress,
    phones,
    emails,
    addresses,
    useBillingAsService: true,
    notes: trimmedNotes,
  };
}

export default function EstimateBuilderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const customerIdParam = useMemo(() => {
    const raw = params.customerId;
    if (Array.isArray(raw)) return raw[0] ?? "";
    return typeof raw === "string" ? raw : "";
  }, [params.customerId]);

  const customerNameParam = useMemo(() => {
    const raw = params.customerName;
    if (Array.isArray(raw)) return raw[0] ?? "";
    return typeof raw === "string" ? raw : "";
  }, [params.customerName]);

  const isCustomerLocked = !!customerIdParam;

  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [savingEstimate, setSavingEstimate] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [estimatingSettings, setEstimatingSettings] =
    useState<EstimatingSettings>(getDefaultEstimatingSettings());
  const [branding, setBranding] = useState<CompanyBranding>(defaultBranding);
  const [searchQuery, setSearchQuery] = useState("");

  const [selectCustomerModalVisible, setSelectCustomerModalVisible] =
    useState(false);
  const [addCustomerModalVisible, setAddCustomerModalVisible] = useState(false);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [mode, setMode] = useState<EstimateMode>("package");
  const [selectedPackage, setSelectedPackage] =
    useState<PackageType>("package1");

  const [rooms, setRooms] = useState<Room[]>([createEmptyRoom()]);
  const [customLineItems, setCustomLineItems] = useState<LineItem[]>([
    createEmptyLineItem(),
  ]);

  const [newCustomer, setNewCustomer] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    notes: "",
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoadingCustomers(true);

        const [loadedCustomers, loadedSettings, loadedBranding] =
          await Promise.all([
            loadCustomers(),
            loadEstimatingSettings(),
            loadCompanyBranding().catch(() => defaultBranding),
          ]);

        setCustomers(loadedCustomers);
        setEstimatingSettings(loadedSettings);
        setBranding(loadedBranding || defaultBranding);

        if (customerIdParam) {
          const matchedCustomer =
            loadedCustomers.find((c) => String(c.id) === String(customerIdParam)) || null;
          setSelectedCustomer(matchedCustomer);
        }
      } catch (error) {
        console.error("Error loading customers/settings:", error);
        setCustomers([]);
        setEstimatingSettings(getDefaultEstimatingSettings());
        setBranding(defaultBranding);
      } finally {
        setLoadingCustomers(false);
      }
    };

    loadData();
  }, [customerIdParam]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    if (!q) return customers;

    return customers.filter((customer) => {
      const name = customer.name?.toLowerCase?.() || "";
      const email = getCustomerDefaultEmailLine(customer).toLowerCase();
      const phone = getCustomerDefaultPhoneLine(customer).toLowerCase();
      const address = getCustomerDefaultAddressLine(customer).toLowerCase();

      return (
        name.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        address.includes(q)
      );
    });
  }, [customers, searchQuery]);

  const packageLineItems = useMemo(() => {
    return rooms.map((room, index) => {
      const roomName = room.name.trim() || `Room ${index + 1}`;
      const roomPrice = calculatePackageRoomPrice(
        room,
        selectedPackage,
        estimatingSettings
      );
      const metrics = calculateRoomMetrics(room, estimatingSettings);

      return {
        id: room.id,
        description: `${roomName} - ${PACKAGE_LABELS[selectedPackage]} (${Math.round(
          metrics.wallArea
        )} wall sq ft, ${Math.round(metrics.ceilingArea)} ceiling sq ft)`,
        quantity: 1,
        price: Number(roomPrice.toFixed(2)),
        total: Number(roomPrice.toFixed(2)),
      };
    });
  }, [rooms, selectedPackage, estimatingSettings]);

  const customNormalizedLineItems = useMemo(() => {
    return customLineItems.map((item) => {
      const quantity = Number(item.quantity) || 0;
      const price = Number(item.price) || 0;
      return {
        ...item,
        quantity,
        price,
        total: quantity * price,
      };
    });
  }, [customLineItems]);

  const activeLineItems =
    mode === "package" ? packageLineItems : customNormalizedLineItems;

  const estimateTotal = useMemo(() => {
    return activeLineItems.reduce((sum, item) => sum + (item.total || 0), 0);
  }, [activeLineItems]);

  const brandPrimary = getBrandValue(branding.primaryColor, "#2563EB");
  const brandSecondary = getBrandValue(branding.secondaryColor, "#0F172A");
  const brandAccent = getBrandValue(branding.accentColor, "#E5E7EB");
  const companyName = getBrandValue(branding.companyName, "Paint Office Pro");
  const companyEmail = getBrandValue(branding.email);
  const companyPhone = getBrandValue(branding.phone);
  const companyWebsite = getBrandValue(branding.website);
  const companyAddress = formatBrandAddress(branding);
  const estimateNotes = getBrandValue(branding.estimateNotes);

  const handleBack = () => {
    if (customerIdParam) {
      router.push({
        pathname: "/(tabs)/estimates",
        params: {
          customerId: customerIdParam,
          customerName:
            selectedCustomer?.name || customerNameParam || "",
        },
      });
      return;
    }

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/estimates");
    }
  };

  const handleAddRoom = () => {
    setRooms((prev) => [...prev, createEmptyRoom()]);
  };

  const handleDeleteRoom = (id: string) => {
    setRooms((prev) => prev.filter((room) => room.id !== id));
  };

  const handleUpdateRoom = (
    id: string,
    field: keyof Room,
    value: string | boolean
  ) => {
    setRooms((prev) =>
      prev.map((room) => (room.id === id ? { ...room, [field]: value } : room))
    );
  };

  const handleAddCustomLineItem = () => {
    setCustomLineItems((prev) => [...prev, createEmptyLineItem()]);
  };

  const handleDeleteCustomLineItem = (id: string) => {
    setCustomLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateCustomLineItem = (
    id: string,
    field: "description" | "quantity" | "price",
    value: string
  ) => {
    setCustomLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        if (field === "description") {
          return { ...item, description: value };
        }

        if (field === "quantity") {
          const quantity = parseNumber(value);
          return {
            ...item,
            quantity,
            total: quantity * (Number(item.price) || 0),
          };
        }

        const price = parseNumber(value);
        return {
          ...item,
          price,
          total: (Number(item.quantity) || 0) * price,
        };
      })
    );
  };

  const handleSaveCustomer = async () => {
    if (!newCustomer.name.trim()) {
      Alert.alert("Missing Name", "Please enter a customer name.");
      return;
    }

    try {
      setSavingCustomer(true);

      const payload = buildCustomerPayload(newCustomer);
      const savedCustomer = await saveCustomer(payload);

      const loadedCustomers = await loadCustomers();
      setCustomers(loadedCustomers);
      setSelectedCustomer(savedCustomer);

      setNewCustomer({
        name: "",
        email: "",
        phone: "",
        address: "",
        notes: "",
      });

      setAddCustomerModalVisible(false);
    } catch (error) {
      console.error("Error saving customer:", error);
      Alert.alert("Error", "Failed to save customer.");
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleSaveEstimate = async () => {
    if (!selectedCustomer) {
      Alert.alert("Select Customer", "Please select a customer first.");
      return;
    }

    if (mode === "package") {
      const hasValidRoom = rooms.some(
        (room) =>
          room.name.trim() ||
          parseNumber(room.length) > 0 ||
          parseNumber(room.width) > 0
      );

      if (!hasValidRoom) {
        Alert.alert("Add Room", "Please add at least one room.");
        return;
      }
    }

    if (mode === "custom") {
      const hasValidLineItem = customNormalizedLineItems.some(
        (item) => item.description.trim() || item.quantity > 0 || item.price > 0
      );

      if (!hasValidLineItem) {
        Alert.alert("Add Line Item", "Please add at least one line item.");
        return;
      }
    }

    try {
      setSavingEstimate(true);

      const filteredLineItems = activeLineItems
        .filter(
          (item) =>
            item.description.trim() ||
            Number(item.quantity) > 0 ||
            Number(item.price) > 0
        )
        .map((item) => ({
          ...item,
          description: item.description.trim(),
          quantity: Number(item.quantity) || 0,
          price: Number(item.price) || 0,
          total: (Number(item.quantity) || 0) * (Number(item.price) || 0),
        }));

      const isPackage = mode === "package";

      const normalizedRooms = isPackage
        ? rooms.map((room) => ({
            id: room.id,
            name: room.name,
            length: room.length,
            width: room.width,
            height: room.height,
            swingDoors: room.swingDoors,
            bifoldDoors: room.bifoldDoors,
            pocketDoors: room.pocketDoors,
            windows: room.windows,
            includeDoors: room.includeDoors,
            includeWindows: room.includeWindows,
            includeBaseboards: room.includeBaseboards,
            includeCrownMolding: room.includeCrownMolding,
            includeWindowCasings: room.includeWindowCasings,
            includeDoorCasings: room.includeDoorCasings,
            doors: room.swingDoors,
          }))
        : undefined;

      const packageTotals = isPackage
        ? {
            package1: formatCurrency(
              rooms.reduce(
                (sum, room) =>
                  sum +
                  calculatePackageRoomPrice(
                    room,
                    "package1",
                    estimatingSettings
                  ),
                0
              )
            ),
            package2: formatCurrency(
              rooms.reduce(
                (sum, room) =>
                  sum +
                  calculatePackageRoomPrice(
                    room,
                    "package2",
                    estimatingSettings
                  ),
                0
              )
            ),
            package3: formatCurrency(
              rooms.reduce(
                (sum, room) =>
                  sum +
                  calculatePackageRoomPrice(
                    room,
                    "package3",
                    estimatingSettings
                  ),
                0
              )
            ),
          }
        : undefined;

      const estimate = await saveEstimate({
        customer_id: customerIdParam || selectedCustomer.id,
        amount: formatCurrency(estimateTotal),
        status: "draft",
        date: new Date().toISOString().split("T")[0],
        lineItems: filteredLineItems,
        estimate_type: isPackage ? "package" : "custom",
        rooms: normalizedRooms,
        selected_package: isPackage ? selectedPackage : undefined,
        package_totals: packageTotals,
      });

      if (customerIdParam) {
        router.push({
          pathname: "/(tabs)/estimates",
          params: {
            customerId: customerIdParam,
            customerName:
              selectedCustomer.name || customerNameParam || "",
          },
        });
      } else {
        router.replace({
          pathname: "/estimate-detail/[id]",
          params: { id: estimate.id },
        });
      }
    } catch (error) {
      console.error("Error saving estimate:", error);
      Alert.alert("Error", "Failed to save estimate.");
    } finally {
      setSavingEstimate(false);
    }
  };

  const renderBooleanToggle = (
    label: string,
    value: boolean,
    onPress: () => void
  ) => {
    return (
      <TouchableOpacity
        onPress={onPress}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#ffffff",
          borderWidth: 1,
          borderColor: value ? brandPrimary : "#d1d5db",
          borderRadius: 10,
          paddingHorizontal: 12,
          paddingVertical: 12,
          marginBottom: 10,
        }}
      >
        <Text style={{ color: "#111827", fontWeight: "600" }}>{label}</Text>
        <View
          style={{
            backgroundColor: value ? brandPrimary : "#e5e7eb",
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
          }}
        >
          <Text
            style={{ color: value ? "#ffffff" : "#374151", fontWeight: "700" }}
          >
            {value ? "Yes" : "No"}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loadingCustomers) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#ffffff",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator size="large" />
        <Text style={{ marginTop: 12, color: "#6b7280" }}>
          Loading estimate builder...
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <View
        style={{
          paddingHorizontal: 24,
          paddingVertical: 16,
          borderBottomWidth: 1,
          borderBottomColor: "#e5e7eb",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <TouchableOpacity
          onPress={handleBack}
          style={{ flexDirection: "row", alignItems: "center" }}
        >
          <ArrowLeft size={20} color="#111827" />
          <Text
            style={{
              marginLeft: 8,
              color: "#111827",
              fontWeight: "600",
              fontSize: 16,
            }}
          >
            Back
          </Text>
        </TouchableOpacity>

        <Text style={{ fontSize: 22, fontWeight: "700", color: "#111827" }}>
          Estimate Builder
        </Text>

        <TouchableOpacity
          onPress={handleSaveEstimate}
          disabled={savingEstimate}
          style={{
            backgroundColor: savingEstimate ? "#93c5fd" : brandPrimary,
            borderRadius: 10,
            paddingHorizontal: 14,
            paddingVertical: 10,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          {savingEstimate ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Save size={16} color="#ffffff" />
              <Text
                style={{ marginLeft: 8, color: "#ffffff", fontWeight: "700" }}
              >
                Save
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 24, paddingBottom: 48 }}
      >
        <View
          style={{
            backgroundColor: brandPrimary,
            borderRadius: 18,
            padding: 18,
            marginBottom: 16,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 14,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: "#dbeafe",
                  fontSize: 12,
                  fontWeight: "700",
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                  marginBottom: 6,
                }}
              >
                {companyName}
              </Text>

              <Text
                style={{
                  color: "#ffffff",
                  fontSize: 24,
                  fontWeight: "800",
                  marginBottom: 8,
                }}
              >
                Create Estimate
              </Text>

              {!!companyEmail && (
                <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 2 }}>
                  {companyEmail}
                </Text>
              )}
              {!!companyPhone && (
                <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 2 }}>
                  {companyPhone}
                </Text>
              )}
              {!!companyWebsite && (
                <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 2 }}>
                  {companyWebsite}
                </Text>
              )}
              {!!companyAddress && (
                <Text style={{ color: "#dbeafe", fontSize: 14, marginTop: 2 }}>
                  {companyAddress}
                </Text>
              )}
            </View>

            {!!branding.logoUri && (
              <Image
                source={{ uri: branding.logoUri }}
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 12,
                  backgroundColor: "#ffffff",
                }}
                resizeMode="contain"
              />
            )}
          </View>
        </View>

        <View
          style={{
            backgroundColor: "#ffffff",
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 14,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <Text
            style={{
              color: brandSecondary,
              fontWeight: "700",
              fontSize: 18,
              marginBottom: 16,
            }}
          >
            Customer
          </Text>

          {selectedCustomer ? (
            <View
              style={{
                backgroundColor: isCustomerLocked ? "#f3f4f6" : "#f9fafb",
                borderWidth: 1,
                borderColor: "#e5e7eb",
                borderRadius: 12,
                padding: 14,
                marginBottom: 12,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "700", color: "#111827" }}>
                {selectedCustomer.name}
              </Text>
              <Text style={{ color: "#6b7280", marginTop: 4 }}>
                {getCustomerDefaultEmailLine(selectedCustomer) || "No email"}
              </Text>
              <Text style={{ color: "#6b7280", marginTop: 2 }}>
                {getCustomerDefaultPhoneLine(selectedCustomer) || "No phone"}
              </Text>
              <Text style={{ color: "#6b7280", marginTop: 2 }}>
                {getCustomerDefaultAddressLine(selectedCustomer) || "No address"}
              </Text>

              {isCustomerLocked ? (
                <Text style={{ fontSize: 12, color: "#666", marginTop: 6 }}>
                  Customer locked from customer record
                </Text>
              ) : null}
            </View>
          ) : (
            <Text style={{ color: "#6b7280", marginBottom: 12 }}>
              No customer selected yet.
            </Text>
          )}

          {!isCustomerLocked ? (
            <View style={{ flexDirection: "row", gap: 12 }}>
              <TouchableOpacity
                onPress={() => setSelectCustomerModalVisible(true)}
                style={{
                  flex: 1,
                  backgroundColor: brandPrimary,
                  borderRadius: 10,
                  paddingVertical: 14,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                  Select Customer
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setAddCustomerModalVisible(true)}
                style={{
                  flex: 1,
                  backgroundColor: "#ffffff",
                  borderWidth: 1,
                  borderColor: "#d1d5db",
                  borderRadius: 10,
                  paddingVertical: 14,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#111827", fontWeight: "700" }}>
                  Add Customer
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        <View
          style={{
            backgroundColor: "#ffffff",
            borderWidth: 1,
            borderColor: "#e5e7eb",
            borderRadius: 14,
            padding: 16,
            marginBottom: 16,
          }}
        >
          <Text
            style={{
              color: brandSecondary,
              fontWeight: "700",
              fontSize: 18,
              marginBottom: 16,
            }}
          >
            Estimate Type
          </Text>

          <View style={{ flexDirection: "row", gap: 12 }}>
            <TouchableOpacity
              onPress={() => setMode("package")}
              style={{
                flex: 1,
                backgroundColor: mode === "package" ? brandPrimary : "#ffffff",
                borderWidth: 1,
                borderColor: mode === "package" ? brandPrimary : "#d1d5db",
                borderRadius: 12,
                paddingVertical: 14,
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: mode === "package" ? "#ffffff" : "#111827",
                  fontWeight: "700",
                }}
              >
                Package
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setMode("custom")}
              style={{
                flex: 1,
                backgroundColor: mode === "custom" ? brandPrimary : "#ffffff",
                borderWidth: 1,
                borderColor: mode === "custom" ? brandPrimary : "#d1d5db",
                borderRadius: 12,
                paddingVertical: 14,
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  color: mode === "custom" ? "#ffffff" : "#111827",
                  fontWeight: "700",
                }}
              >
                Custom
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {mode === "package" ? (
          <>
            <View
              style={{
                backgroundColor: "#ffffff",
                borderWidth: 1,
                borderColor: "#e5e7eb",
                borderRadius: 14,
                padding: 16,
                marginBottom: 16,
              }}
            >
              <Text
                style={{
                  color: brandSecondary,
                  fontWeight: "700",
                  fontSize: 18,
                  marginBottom: 16,
                }}
              >
                Package Selection
              </Text>

              {(["package1", "package2", "package3"] as PackageType[]).map((pkg) => (
                <TouchableOpacity
                  key={pkg}
                  onPress={() => setSelectedPackage(pkg)}
                  style={{
                    borderWidth: 1,
                    borderColor: selectedPackage === pkg ? brandPrimary : "#d1d5db",
                    backgroundColor: selectedPackage === pkg ? "#eff6ff" : "#ffffff",
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 10,
                  }}
                >
                  <Text style={{ color: "#111827", fontWeight: "700" }}>
                    {PACKAGE_LABELS[pkg]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View
              style={{
                backgroundColor: "#ffffff",
                borderWidth: 1,
                borderColor: "#e5e7eb",
                borderRadius: 14,
                padding: 16,
                marginBottom: 16,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                }}
              >
                <Text
                  style={{
                    color: brandSecondary,
                    fontWeight: "700",
                    fontSize: 18,
                  }}
                >
                  Rooms
                </Text>

                <TouchableOpacity
                  onPress={handleAddRoom}
                  style={{
                    backgroundColor: brandPrimary,
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    flexDirection: "row",
                    alignItems: "center",
                  }}
                >
                  <Plus size={16} color="#ffffff" />
                  <Text
                    style={{ marginLeft: 6, color: "#ffffff", fontWeight: "700" }}
                  >
                    Add Room
                  </Text>
                </TouchableOpacity>
              </View>

              {rooms.map((room, index) => {
                const roomTotal = calculatePackageRoomPrice(
                  room,
                  selectedPackage,
                  estimatingSettings
                );
                const metrics = calculateRoomMetrics(room, estimatingSettings);

                return (
                  <View
                    key={room.id}
                    style={{
                      borderWidth: 1,
                      borderColor: "#e5e7eb",
                      borderRadius: 12,
                      padding: 14,
                      marginBottom: 12,
                      backgroundColor: "#f9fafb",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 12,
                      }}
                    >
                      <Text style={{ color: "#111827", fontWeight: "700" }}>
                        Room {index + 1}
                      </Text>

                      {rooms.length > 1 ? (
                        <TouchableOpacity
                          onPress={() => handleDeleteRoom(room.id)}
                          style={{
                            backgroundColor: "#fee2e2",
                            borderRadius: 8,
                            padding: 6,
                          }}
                        >
                          <Trash2 size={16} color="#dc2626" />
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    <View style={{ marginBottom: 12 }}>
                      <Text
                        style={{
                          color: "#111827",
                          fontWeight: "600",
                          marginBottom: 8,
                        }}
                      >
                        Room Name
                      </Text>
                      <TextInput
                        value={room.name}
                        onChangeText={(value) =>
                          handleUpdateRoom(room.id, "name", value)
                        }
                        placeholder="Living Room"
                        placeholderTextColor="#9ca3af"
                        style={{
                          backgroundColor: "#ffffff",
                          borderWidth: 1,
                          borderColor: "#d1d5db",
                          borderRadius: 10,
                          padding: 12,
                          color: "#111827",
                        }}
                      />
                    </View>

                    <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: "#111827",
                            fontWeight: "600",
                            marginBottom: 8,
                          }}
                        >
                          Length
                        </Text>
                        <TextInput
                          value={room.length}
                          onChangeText={(value) =>
                            handleUpdateRoom(room.id, "length", value)
                          }
                          placeholder="12"
                          placeholderTextColor="#9ca3af"
                          keyboardType="numeric"
                          style={{
                            backgroundColor: "#ffffff",
                            borderWidth: 1,
                            borderColor: "#d1d5db",
                            borderRadius: 10,
                            padding: 12,
                            color: "#111827",
                          }}
                        />
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: "#111827",
                            fontWeight: "600",
                            marginBottom: 8,
                          }}
                        >
                          Width
                        </Text>
                        <TextInput
                          value={room.width}
                          onChangeText={(value) =>
                            handleUpdateRoom(room.id, "width", value)
                          }
                          placeholder="10"
                          placeholderTextColor="#9ca3af"
                          keyboardType="numeric"
                          style={{
                            backgroundColor: "#ffffff",
                            borderWidth: 1,
                            borderColor: "#d1d5db",
                            borderRadius: 10,
                            padding: 12,
                            color: "#111827",
                          }}
                        />
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: "#111827",
                            fontWeight: "600",
                            marginBottom: 8,
                          }}
                        >
                          Height
                        </Text>
                        <TextInput
                          value={room.height}
                          onChangeText={(value) =>
                            handleUpdateRoom(room.id, "height", value)
                          }
                          placeholder="8"
                          placeholderTextColor="#9ca3af"
                          keyboardType="numeric"
                          style={{
                            backgroundColor: "#ffffff",
                            borderWidth: 1,
                            borderColor: "#d1d5db",
                            borderRadius: 10,
                            padding: 12,
                            color: "#111827",
                          }}
                        />
                      </View>
                    </View>

                    <View style={{ marginBottom: 12 }}>
                      <Text
                        style={{
                          color: "#111827",
                          fontWeight: "700",
                          fontSize: 16,
                          marginBottom: 10,
                        }}
                      >
                        Door Counts
                      </Text>

                      <View style={{ flexDirection: "row", gap: 12, marginBottom: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              color: "#111827",
                              fontWeight: "600",
                              marginBottom: 8,
                            }}
                          >
                            Swing Doors
                          </Text>
                          <TextInput
                            value={room.swingDoors}
                            onChangeText={(value) =>
                              handleUpdateRoom(room.id, "swingDoors", value)
                            }
                            placeholder="1"
                            placeholderTextColor="#9ca3af"
                            keyboardType="numeric"
                            style={{
                              backgroundColor: "#ffffff",
                              borderWidth: 1,
                              borderColor: "#d1d5db",
                              borderRadius: 10,
                              padding: 12,
                              color: "#111827",
                            }}
                          />
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              color: "#111827",
                              fontWeight: "600",
                              marginBottom: 8,
                            }}
                          >
                            Bifold Doors
                          </Text>
                          <TextInput
                            value={room.bifoldDoors}
                            onChangeText={(value) =>
                              handleUpdateRoom(room.id, "bifoldDoors", value)
                            }
                            placeholder="0"
                            placeholderTextColor="#9ca3af"
                            keyboardType="numeric"
                            style={{
                              backgroundColor: "#ffffff",
                              borderWidth: 1,
                              borderColor: "#d1d5db",
                              borderRadius: 10,
                              padding: 12,
                              color: "#111827",
                            }}
                          />
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              color: "#111827",
                              fontWeight: "600",
                              marginBottom: 8,
                            }}
                          >
                            Pocket Doors
                          </Text>
                          <TextInput
                            value={room.pocketDoors}
                            onChangeText={(value) =>
                              handleUpdateRoom(room.id, "pocketDoors", value)
                            }
                            placeholder="0"
                            placeholderTextColor="#9ca3af"
                            keyboardType="numeric"
                            style={{
                              backgroundColor: "#ffffff",
                              borderWidth: 1,
                              borderColor: "#d1d5db",
                              borderRadius: 10,
                              padding: 12,
                              color: "#111827",
                            }}
                          />
                        </View>
                      </View>

                      <View>
                        <Text
                          style={{
                            color: "#111827",
                            fontWeight: "600",
                            marginBottom: 8,
                          }}
                        >
                          Windows
                        </Text>
                        <TextInput
                          value={room.windows}
                          onChangeText={(value) =>
                            handleUpdateRoom(room.id, "windows", value)
                          }
                          placeholder="1"
                          placeholderTextColor="#9ca3af"
                          keyboardType="numeric"
                          style={{
                            backgroundColor: "#ffffff",
                            borderWidth: 1,
                            borderColor: "#d1d5db",
                            borderRadius: 10,
                            padding: 12,
                            color: "#111827",
                          }}
                        />
                      </View>
                    </View>

                    <View style={{ marginBottom: 12 }}>
                      <Text
                        style={{
                          color: "#111827",
                          fontWeight: "700",
                          fontSize: 16,
                          marginBottom: 10,
                        }}
                      >
                        Options for Package 3
                      </Text>

                      {renderBooleanToggle("Include Doors", room.includeDoors, () =>
                        handleUpdateRoom(room.id, "includeDoors", !room.includeDoors)
                      )}
                      {renderBooleanToggle("Include Windows", room.includeWindows, () =>
                        handleUpdateRoom(room.id, "includeWindows", !room.includeWindows)
                      )}
                      {renderBooleanToggle("Include Baseboards", room.includeBaseboards, () =>
                        handleUpdateRoom(
                          room.id,
                          "includeBaseboards",
                          !room.includeBaseboards
                        )
                      )}
                      {renderBooleanToggle(
                        "Include Crown Molding",
                        room.includeCrownMolding,
                        () =>
                          handleUpdateRoom(
                            room.id,
                            "includeCrownMolding",
                            !room.includeCrownMolding
                          )
                      )}
                      {renderBooleanToggle(
                        "Include Window Casings",
                        room.includeWindowCasings,
                        () =>
                          handleUpdateRoom(
                            room.id,
                            "includeWindowCasings",
                            !room.includeWindowCasings
                          )
                      )}
                      {renderBooleanToggle(
                        "Include Door Casings",
                        room.includeDoorCasings,
                        () =>
                          handleUpdateRoom(
                            room.id,
                            "includeDoorCasings",
                            !room.includeDoorCasings
                          )
                      )}
                    </View>

                    <View
                      style={{
                        backgroundColor: "#ffffff",
                        borderWidth: 1,
                        borderColor: "#e5e7eb",
                        borderRadius: 10,
                        padding: 12,
                      }}
                    >
                      <Text style={{ color: "#6b7280" }}>
                        Wall Area: {Math.round(metrics.wallArea)} sq ft
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Ceiling Area: {Math.round(metrics.ceilingArea)} sq ft
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Swing Doors: {metrics.swingDoors}
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Bifold Doors: {metrics.bifoldDoors}
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Pocket Doors: {metrics.pocketDoors}
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Windows: {metrics.windows}
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Baseboards: {metrics.baseboardLf.toFixed(2)} lf
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Crown Molding: {metrics.crownMoldingLf.toFixed(2)} lf
                      </Text>

                      <Text
                        style={{
                          color: "#111827",
                          marginTop: 10,
                          fontWeight: "600",
                        }}
                      >
                        Paint Needed:
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Walls:{" "}
                        {formatPaintAmount(
                          metrics.wallsPaintGallonsRounded,
                          "gallon"
                        )}
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Ceilings:{" "}
                        {formatPaintAmount(
                          metrics.ceilingsPaintGallonsRounded,
                          "gallon"
                        )}
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Doors:{" "}
                        {formatPaintAmount(
                          metrics.doorsPaintGallonsRounded,
                          "quart"
                        )}
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Windows:{" "}
                        {formatPaintAmount(
                          metrics.windowsPaintGallonsRounded,
                          "quart"
                        )}
                      </Text>
                      <Text style={{ color: "#6b7280", marginTop: 4 }}>
                        Trim:{" "}
                        {formatPaintAmount(
                          metrics.trimPaintGallonsRounded,
                          "quart"
                        )}
                      </Text>

                      <Text
                        style={{
                          color: "#111827",
                          fontWeight: "700",
                          fontSize: 16,
                          marginTop: 8,
                        }}
                      >
                        Room Total: {formatCurrency(roomTotal)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        ) : (
          <View
            style={{
              backgroundColor: "#ffffff",
              borderWidth: 1,
              borderColor: "#e5e7eb",
              borderRadius: 14,
              padding: 16,
              marginBottom: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <Text
                style={{
                  color: brandSecondary,
                  fontWeight: "700",
                  fontSize: 18,
                }}
              >
                Custom Line Items
              </Text>

              <TouchableOpacity
                onPress={handleAddCustomLineItem}
                style={{
                  backgroundColor: brandPrimary,
                  borderRadius: 10,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  flexDirection: "row",
                  alignItems: "center",
                }}
              >
                <Plus size={16} color="#ffffff" />
                <Text
                  style={{ marginLeft: 6, color: "#ffffff", fontWeight: "700" }}
                >
                  Add Item
                </Text>
              </TouchableOpacity>
            </View>

            {customLineItems.map((item, index) => (
              <View
                key={item.id}
                style={{
                  borderWidth: 1,
                  borderColor: "#e5e7eb",
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 12,
                  backgroundColor: "#f9fafb",
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <Text style={{ color: "#111827", fontWeight: "700" }}>
                    Item {index + 1}
                  </Text>

                  {customLineItems.length > 1 ? (
                    <TouchableOpacity
                      onPress={() => handleDeleteCustomLineItem(item.id)}
                      style={{
                        backgroundColor: "#fee2e2",
                        borderRadius: 8,
                        padding: 6,
                      }}
                    >
                      <Trash2 size={16} color="#dc2626" />
                    </TouchableOpacity>
                  ) : null}
                </View>

                <View style={{ marginBottom: 12 }}>
                  <Text
                    style={{
                      color: "#111827",
                      fontWeight: "600",
                      marginBottom: 8,
                    }}
                  >
                    Description
                  </Text>
                  <TextInput
                    value={item.description}
                    onChangeText={(value) =>
                      handleUpdateCustomLineItem(item.id, "description", value)
                    }
                    placeholder="Interior painting labor"
                    placeholderTextColor="#9ca3af"
                    style={{
                      backgroundColor: "#ffffff",
                      borderWidth: 1,
                      borderColor: "#d1d5db",
                      borderRadius: 10,
                      padding: 12,
                      color: "#111827",
                    }}
                  />
                </View>

                <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: "#111827",
                        fontWeight: "600",
                        marginBottom: 8,
                      }}
                    >
                      Quantity
                    </Text>
                    <TextInput
                      value={String(item.quantity)}
                      onChangeText={(value) =>
                        handleUpdateCustomLineItem(item.id, "quantity", value)
                      }
                      placeholder="1"
                      placeholderTextColor="#9ca3af"
                      keyboardType="numeric"
                      style={{
                        backgroundColor: "#ffffff",
                        borderWidth: 1,
                        borderColor: "#d1d5db",
                        borderRadius: 10,
                        padding: 12,
                        color: "#111827",
                      }}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: "#111827",
                        fontWeight: "600",
                        marginBottom: 8,
                      }}
                    >
                      Price
                    </Text>
                    <TextInput
                      value={item.price ? String(item.price) : ""}
                      onChangeText={(value) =>
                        handleUpdateCustomLineItem(item.id, "price", value)
                      }
                      placeholder="0.00"
                      placeholderTextColor="#9ca3af"
                      keyboardType="numeric"
                      style={{
                        backgroundColor: "#ffffff",
                        borderWidth: 1,
                        borderColor: "#d1d5db",
                        borderRadius: 10,
                        padding: 12,
                        color: "#111827",
                      }}
                    />
                  </View>
                </View>

                <Text style={{ color: "#111827", fontWeight: "700" }}>
                  Line Total: {formatCurrency(item.total)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {!!estimateNotes && (
          <View
            style={{
              backgroundColor: "#ffffff",
              borderWidth: 1,
              borderColor: "#e5e7eb",
              borderRadius: 14,
              padding: 16,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                color: brandSecondary,
                fontWeight: "700",
                fontSize: 18,
                marginBottom: 10,
              }}
            >
              Default Estimate Notes
            </Text>
            <Text
              style={{
                color: "#475569",
                lineHeight: 22,
              }}
            >
              {estimateNotes}
            </Text>
          </View>
        )}

        <View
          style={{
            backgroundColor: brandAccent || "#eff6ff",
            borderWidth: 1,
            borderColor: "#bfdbfe",
            borderRadius: 14,
            padding: 18,
          }}
        >
          <Text style={{ color: brandPrimary, fontWeight: "600", marginBottom: 6 }}>
            Estimate Summary
          </Text>
          <Text style={{ color: "#111827", fontSize: 28, fontWeight: "700" }}>
            {formatCurrency(estimateTotal)}
          </Text>
          <Text style={{ color: "#6b7280", marginTop: 8 }}>
            {mode === "package"
              ? `${PACKAGE_LABELS[selectedPackage]} across ${rooms.length} room(s)`
              : `${customNormalizedLineItems.length} custom item(s)`}
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={selectCustomerModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectCustomerModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.6)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              maxHeight: "80%",
              backgroundColor: "#ffffff",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 24,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <Text style={{ fontSize: 22, fontWeight: "700", color: "#111827" }}>
                Select Customer
              </Text>
              <TouchableOpacity onPress={() => setSelectCustomerModalVisible(false)}>
                <X size={24} color="#111827" />
              </TouchableOpacity>
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: "#ffffff",
                borderWidth: 1,
                borderColor: "#d1d5db",
                borderRadius: 12,
                paddingHorizontal: 16,
                marginBottom: 16,
              }}
            >
              <Search size={20} color="#6b7280" />
              <TextInput
                style={{ flex: 1, paddingVertical: 12, color: "#111827", marginLeft: 12 }}
                placeholder="Search customers..."
                placeholderTextColor="#9ca3af"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>

            <FlatList
              data={filteredCustomers}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 12 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => {
                    setSelectedCustomer(item);
                    setSelectCustomerModalVisible(false);
                  }}
                  style={{
                    backgroundColor: "#ffffff",
                    borderWidth: 1,
                    borderColor: "#e5e7eb",
                    borderRadius: 12,
                    padding: 16,
                    marginBottom: 12,
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: "600", color: "#111827" }}>
                      {item.name}
                    </Text>
                    <Text style={{ fontSize: 14, color: "#6b7280", marginTop: 4 }}>
                      {getCustomerDefaultEmailLine(item) || "No email"}
                    </Text>
                    <Text style={{ fontSize: 14, color: "#6b7280" }}>
                      {getCustomerDefaultPhoneLine(item) || "No phone"}
                    </Text>
                    <Text style={{ fontSize: 14, color: "#6b7280" }}>
                      {getCustomerDefaultAddressLine(item) || "No address"}
                    </Text>
                  </View>
                  {selectedCustomer?.id === item.id ? (
                    <Check size={20} color={brandPrimary} />
                  ) : null}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={{ alignItems: "center", paddingVertical: 32 }}>
                  <Text style={{ color: "#6b7280" }}>No customers found</Text>
                </View>
              }
            />

            <TouchableOpacity
              onPress={() => {
                setSelectCustomerModalVisible(false);
                setAddCustomerModalVisible(true);
              }}
              style={{
                marginTop: 8,
                backgroundColor: brandPrimary,
                borderRadius: 12,
                paddingVertical: 14,
                paddingHorizontal: 24,
              }}
            >
              <Text style={{ color: "#ffffff", fontWeight: "700", textAlign: "center" }}>
                Add New Customer
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={addCustomerModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAddCustomerModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.6)",
              justifyContent: "flex-end",
            }}
          >
            <View
              style={{
                height: "88%",
                backgroundColor: "#ffffff",
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  paddingHorizontal: 24,
                  paddingTop: 20,
                  paddingBottom: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: "#e5e7eb",
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={{ fontSize: 22, fontWeight: "700", color: "#111827" }}>
                  Add New Customer
                </Text>
                <TouchableOpacity onPress={() => setAddCustomerModalVisible(false)}>
                  <X size={24} color="#6b7280" />
                </TouchableOpacity>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: 24,
                  paddingTop: 20,
                  paddingBottom: 20,
                }}
              >
                <View style={{ marginBottom: 16 }}>
                  <Text style={{ color: "#111827", fontWeight: "600", marginBottom: 8 }}>
                    Name *
                  </Text>
                  <TextInput
                    value={newCustomer.name}
                    onChangeText={(text) => setNewCustomer({ ...newCustomer, name: text })}
                    placeholder="Enter customer name"
                    placeholderTextColor="#9ca3af"
                    style={{
                      backgroundColor: "#ffffff",
                      borderWidth: 1,
                      borderColor: "#d1d5db",
                      borderRadius: 10,
                      padding: 12,
                      color: "#111827",
                    }}
                  />
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={{ color: "#111827", fontWeight: "600", marginBottom: 8 }}>
                    Phone
                  </Text>
                  <TextInput
                    value={newCustomer.phone}
                    onChangeText={(text) => setNewCustomer({ ...newCustomer, phone: text })}
                    placeholder="(555) 123-4567"
                    placeholderTextColor="#9ca3af"
                    keyboardType="phone-pad"
                    style={{
                      backgroundColor: "#ffffff",
                      borderWidth: 1,
                      borderColor: "#d1d5db",
                      borderRadius: 10,
                      padding: 12,
                      color: "#111827",
                    }}
                  />
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={{ color: "#111827", fontWeight: "600", marginBottom: 8 }}>
                    Email
                  </Text>
                  <TextInput
                    value={newCustomer.email}
                    onChangeText={(text) => setNewCustomer({ ...newCustomer, email: text })}
                    placeholder="email@example.com"
                    placeholderTextColor="#9ca3af"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={{
                      backgroundColor: "#ffffff",
                      borderWidth: 1,
                      borderColor: "#d1d5db",
                      borderRadius: 10,
                      padding: 12,
                      color: "#111827",
                    }}
                  />
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={{ color: "#111827", fontWeight: "600", marginBottom: 8 }}>
                    Address
                  </Text>
                  <TextInput
                    value={newCustomer.address}
                    onChangeText={(text) => setNewCustomer({ ...newCustomer, address: text })}
                    placeholder="123 Main St, City, State"
                    placeholderTextColor="#9ca3af"
                    style={{
                      backgroundColor: "#ffffff",
                      borderWidth: 1,
                      borderColor: "#d1d5db",
                      borderRadius: 10,
                      padding: 12,
                      color: "#111827",
                    }}
                  />
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={{ color: "#111827", fontWeight: "600", marginBottom: 8 }}>
                    Notes
                  </Text>
                  <TextInput
                    value={newCustomer.notes}
                    onChangeText={(text) => setNewCustomer({ ...newCustomer, notes: text })}
                    placeholder="Additional notes..."
                    placeholderTextColor="#9ca3af"
                    multiline
                    textAlignVertical="top"
                    style={{
                      backgroundColor: "#ffffff",
                      borderWidth: 1,
                      borderColor: "#d1d5db",
                      borderRadius: 10,
                      padding: 12,
                      minHeight: 100,
                      color: "#111827",
                    }}
                  />
                </View>
              </ScrollView>

              <View
                style={{
                  paddingHorizontal: 24,
                  paddingTop: 14,
                  paddingBottom: 22,
                  borderTopWidth: 1,
                  borderTopColor: "#e5e7eb",
                  flexDirection: "row",
                  gap: 12,
                }}
              >
                <TouchableOpacity
                  onPress={() => setAddCustomerModalVisible(false)}
                  style={{
                    flex: 1,
                    backgroundColor: "#ffffff",
                    borderWidth: 1,
                    borderColor: "#d1d5db",
                    borderRadius: 12,
                    paddingVertical: 14,
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "#111827", fontWeight: "700" }}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSaveCustomer}
                  disabled={savingCustomer}
                  style={{
                    flex: 1,
                    backgroundColor: savingCustomer ? "#93c5fd" : brandPrimary,
                    borderRadius: 12,
                    paddingVertical: 14,
                    alignItems: "center",
                  }}
                >
                  {savingCustomer ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                      Save Customer
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}