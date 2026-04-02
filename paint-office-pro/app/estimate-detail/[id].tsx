import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ArrowLeft,
  Save,
  User,
  Mail,
  Phone,
  MapPin,
  FileText,
  Plus,
  Trash2,
} from "lucide-react-native";

import {
  getEstimateById,
  updateEstimate,
  type Estimate,
  type EstimateRoom,
  type PackageType,
  type PackageTotals,
} from "@/lib/estimates";
import {
  getCustomerById,
  getCustomerDefaultAddressLine,
  getCustomerDefaultEmailLine,
  getCustomerDefaultPhoneLine,
  type Customer,
} from "@/lib/customers";
import {
  loadEstimatingSettings,
  getDefaultEstimatingSettings,
  type EstimatingSettings,
} from "@/lib/estimatingSettings";
import {
  loadCompanyBranding,
  type CompanyBranding,
} from "@/lib/company";

const ESTIMATES_KEY = "@app_estimates";

type EditableLineItem = {
  id: string;
  description: string;
  quantity: number;
  price: number;
  total: number;
};

type EstimateMode = "custom" | "package";

type EditableRoom = {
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

const createId = (): string =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const createEmptyLineItem = (): EditableLineItem => ({
  id: createId(),
  description: "",
  quantity: 1,
  price: 0,
  total: 0,
});

const createEmptyRoom = (): EditableRoom => ({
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

const parseNumberInput = (value: string): number => {
  if (!value) return 0;
  const cleaned = value.replace(/[^0-9.-]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatCurrency = (value: number): string => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return `$${safeValue.toFixed(2)}`;
};

const parseCurrency = (value: string | undefined | null): number => {
  if (!value) return 0;
  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const getEstimateMode = (estimate: Estimate | null): EstimateMode => {
  if (!estimate) return "custom";
  if (estimate.estimate_type === "package") return "package";
  return "custom";
};

const mapLineItems = (rawLineItems: any[] | undefined): EditableLineItem[] => {
  if (!Array.isArray(rawLineItems)) return [];

  return rawLineItems.map((item) => {
    const quantity = Number(item?.quantity) || 0;
    const price = Number(item?.price) || 0;

    return {
      id: item?.id || createId(),
      description: item?.description || "",
      quantity,
      price,
      total: quantity * price,
    };
  });
};

const mapRooms = (rawRooms: EstimateRoom[] | undefined): EditableRoom[] => {
  if (!Array.isArray(rawRooms)) return [];

  return rawRooms.map((room) => ({
    id: room?.id || createId(),
    name: room?.name || "",
    length: String(room?.length ?? ""),
    width: String(room?.width ?? ""),
    height: String(room?.height ?? "8"),
    swingDoors: String(room?.swingDoors ?? room?.doors ?? "0"),
    bifoldDoors: String(room?.bifoldDoors ?? "0"),
    pocketDoors: String(room?.pocketDoors ?? "0"),
    windows: String(room?.windows ?? "0"),
    includeDoors: room?.includeDoors ?? true,
    includeWindows: room?.includeWindows ?? true,
    includeBaseboards: room?.includeBaseboards ?? true,
    includeCrownMolding: room?.includeCrownMolding ?? false,
    includeWindowCasings: room?.includeWindowCasings ?? true,
    includeDoorCasings: room?.includeDoorCasings ?? true,
    doors: String(room?.doors ?? room?.swingDoors ?? "0"),
  }));
};

const normalizePackageTotals = (
  packageTotals?: PackageTotals
): PackageTotals => ({
  package1: formatCurrency(parseCurrency(packageTotals?.package1)),
  package2: formatCurrency(parseCurrency(packageTotals?.package2)),
  package3: formatCurrency(parseCurrency(packageTotals?.package3)),
});

const getSelectedPackageAmount = (
  selectedPackage: PackageType,
  packageTotals: PackageTotals
): string => {
  return packageTotals[selectedPackage] || "$0.00";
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
  room: EditableRoom,
  settings: EstimatingSettings
) => {
  const length = parseNumberInput(room.length);
  const width = parseNumberInput(room.width);
  const height = parseNumberInput(room.height);

  const swingDoors = parseNumberInput(room.swingDoors);
  const bifoldDoors = parseNumberInput(room.bifoldDoors);
  const pocketDoors = parseNumberInput(room.pocketDoors);
  const windows = parseNumberInput(room.windows);

  const totalDoors = swingDoors + bifoldDoors + pocketDoors;
  const perimeter = 2 * (length + width);
  const wallAreaRaw = perimeter * height;

  let openingDeduction = 0;

  if (settings.deduct_openings_from_walls) {
    openingDeduction =
      swingDoors * (settings.swing_door_deduction_sqft || 0) +
      bifoldDoors * (settings.bifold_door_deduction_sqft || 0) +
      pocketDoors * (settings.pocket_door_deduction_sqft || 0) +
      windows * (settings.window_deduction_sqft || 0);
  }

  const wallArea = Math.max(0, wallAreaRaw - openingDeduction);
  const ceilingArea = Math.max(0, length * width);

  const baseboardLf = perimeter;
  const crownMoldingLf = perimeter;
  const windowCasingCount = windows;
  const doorCasingCount = totalDoors;

  return {
    wallArea,
    wallAreaRaw,
    openingDeduction,
    ceilingArea,
    swingDoors,
    bifoldDoors,
    pocketDoors,
    totalDoors,
    windows,
    perimeter,
    baseboardLf,
    crownMoldingLf,
    windowCasingCount,
    doorCasingCount,
  };
};

const calculatePackageRoomPrice = (
  room: EditableRoom,
  pkg: PackageType,
  settings: EstimatingSettings
) => {
  const metrics = calculateRoomMetrics(room, settings);

  const wallsCost = metrics.wallArea * (settings.wall_rate_per_sqft || 0);
  const ceilingCost = metrics.ceilingArea * (settings.ceiling_rate_per_sqft || 0);

  const doorsCost =
    metrics.swingDoors * (settings.swing_door_rate_each || 0) +
    metrics.bifoldDoors * (settings.bifold_door_rate_each || 0) +
    metrics.pocketDoors * (settings.pocket_door_rate_each || 0);

  const windowsCost = metrics.windows * (settings.window_rate_each || 0);

  const baseboardsCost = room.includeBaseboards
    ? metrics.baseboardLf * (settings.baseboard_rate_per_lf || 0)
    : 0;

  const crownCost = room.includeCrownMolding
    ? metrics.crownMoldingLf * (settings.crown_molding_rate_per_lf || 0)
    : 0;

  const windowCasingsCost = room.includeWindowCasings
    ? metrics.windowCasingCount * (settings.window_casing_rate_each || 0)
    : 0;

  const doorCasingsCost = room.includeDoorCasings
    ? metrics.doorCasingCount * (settings.door_casing_rate_each || 0)
    : 0;

  if (pkg === "package1") return wallsCost;
  if (pkg === "package2") return wallsCost + ceilingCost;

  const package3OptionsCost =
    (room.includeDoors ? doorsCost : 0) +
    (room.includeWindows ? windowsCost : 0) +
    baseboardsCost +
    crownCost +
    windowCasingsCost +
    doorCasingsCost;

  return wallsCost + ceilingCost + package3OptionsCost;
};

const recalculatePackageTotalsFromRooms = (
  rooms: EditableRoom[],
  settings: EstimatingSettings
): PackageTotals => {
  const package1 = rooms.reduce(
    (sum, room) => sum + calculatePackageRoomPrice(room, "package1", settings),
    0
  );
  const package2 = rooms.reduce(
    (sum, room) => sum + calculatePackageRoomPrice(room, "package2", settings),
    0
  );
  const package3 = rooms.reduce(
    (sum, room) => sum + calculatePackageRoomPrice(room, "package3", settings),
    0
  );

  return {
    package1: formatCurrency(package1),
    package2: formatCurrency(package2),
    package3: formatCurrency(package3),
  };
};

export default function EstimateDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const mountedRef = useRef(true);

  const estimateId = useMemo(() => {
    const raw = params.id;
    if (Array.isArray(raw)) return raw[0] ?? "";
    if (typeof raw === "string") return raw;
    return "";
  }, [params.id]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingProposal, setSendingProposal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [amount, setAmount] = useState("");
  const [screenError, setScreenError] = useState("");
  const [lineItems, setLineItems] = useState<EditableLineItem[]>([]);
  const [estimateMode, setEstimateMode] = useState<EstimateMode>("custom");
  const [rooms, setRooms] = useState<EditableRoom[]>([]);
  const [selectedPackage, setSelectedPackage] =
    useState<PackageType>("package1");
  const [packageTotals, setPackageTotals] = useState<PackageTotals>({
    package1: "$0.00",
    package2: "$0.00",
    package3: "$0.00",
  });
  const [settings, setSettings] = useState<EstimatingSettings>(
    getDefaultEstimatingSettings()
  );
  const [branding, setBranding] = useState<CompanyBranding>(defaultBranding);

  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState("");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const loadEstimateData = async () => {
      if (!estimateId) {
        timeoutId = setTimeout(() => {
          if (!mountedRef.current) return;
          if (!estimateId) {
            setScreenError("No estimate ID provided");
            setLoading(false);
          }
        }, 400);
        return;
      }

      try {
        if (mountedRef.current) {
          setLoading(true);
          setScreenError("");
          setEstimate(null);
          setCustomer(null);
          setLineItems([]);
          setRooms([]);
          setEstimateMode("custom");
        }

        const [loadedEstimate, loadedSettings, loadedBranding] = await Promise.all([
          getEstimateById(estimateId),
          loadEstimatingSettings().catch(() => getDefaultEstimatingSettings()),
          loadCompanyBranding().catch(() => defaultBranding),
        ]);

        if (!loadedEstimate) {
          if (mountedRef.current) {
            setScreenError("Estimate not found");
            setLoading(false);
          }
          return;
        }

        const loadedCustomer = await getCustomerById(loadedEstimate.customer_id);
        const detectedMode = getEstimateMode(loadedEstimate);

        const initialLineItems =
          detectedMode === "custom"
            ? mapLineItems(loadedEstimate.lineItems)
            : [];

        const initialRooms =
          detectedMode === "package" ? mapRooms(loadedEstimate.rooms) : [];

        const initialPackageTotals =
          detectedMode === "package"
            ? normalizePackageTotals(
                loadedEstimate.package_totals ||
                  recalculatePackageTotalsFromRooms(initialRooms, loadedSettings)
              )
            : {
                package1: "$0.00",
                package2: "$0.00",
                package3: "$0.00",
              };

        const initialSelectedPackage =
          loadedEstimate.selected_package || "package1";

        if (mountedRef.current) {
          setSettings(loadedSettings);
          setBranding(loadedBranding || defaultBranding);
          setEstimate(loadedEstimate);
          setCustomer(loadedCustomer);
          setEstimateMode(detectedMode);
          setLineItems(initialLineItems);
          setRooms(initialRooms);
          setSelectedPackage(initialSelectedPackage);
          setPackageTotals(initialPackageTotals);

          if (detectedMode === "custom") {
            const calculatedAmount =
              initialLineItems.length > 0
                ? formatCurrency(
                    initialLineItems.reduce((sum, item) => sum + item.total, 0)
                  )
                : loadedEstimate.amount || "$0.00";

            setAmount(calculatedAmount);
          } else {
            setAmount(
              getSelectedPackageAmount(
                initialSelectedPackage,
                initialPackageTotals
              )
            );
          }

          setLoading(false);
        }
      } catch (error) {
        console.error("Error loading estimate:", error);
        if (mountedRef.current) {
          setScreenError("Failed to load estimate");
          setLoading(false);
        }
      }
    };

    loadEstimateData();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [estimateId]);

  const lineItemsTotal = useMemo(() => {
    return lineItems.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  }, [lineItems]);

  useEffect(() => {
    if (estimateMode === "custom" && lineItems.length > 0) {
      setAmount(formatCurrency(lineItemsTotal));
    }
  }, [estimateMode, lineItems, lineItemsTotal]);

  useEffect(() => {
    if (estimateMode === "package") {
      const recalculatedTotals = recalculatePackageTotalsFromRooms(
        rooms,
        settings
      );
      setPackageTotals(recalculatedTotals);
      setAmount(getSelectedPackageAmount(selectedPackage, recalculatedTotals));
    }
  }, [estimateMode, rooms, selectedPackage, settings]);

  const brandPrimary = getBrandValue(branding.primaryColor, "#2563EB");
  const brandSecondary = getBrandValue(branding.secondaryColor, "#0F172A");
  const brandAccent = getBrandValue(branding.accentColor, "#E5E7EB");
  const companyName = getBrandValue(branding.companyName, "Paint Office Pro");
  const legalName = getBrandValue(branding.legalBusinessName);
  const ownerName = getBrandValue(branding.ownerName);
  const companyEmail = getBrandValue(branding.email);
  const companyPhone = getBrandValue(branding.phone);
  const companyWebsite = getBrandValue(branding.website);
  const companyAddress = formatBrandAddress(branding);
  const estimateNotes = getBrandValue(branding.estimateNotes);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/estimates");
    }
  };

  const handleAddLineItem = () => {
    if (estimateMode !== "custom") return;
    setLineItems((prev) => [...prev, createEmptyLineItem()]);
  };

  const handleDeleteLineItem = (id: string) => {
    if (estimateMode !== "custom") return;
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateLineItem = (
    id: string,
    field: "description" | "quantity" | "price",
    value: string
  ) => {
    if (estimateMode !== "custom") return;

    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        if (field === "description") {
          return {
            ...item,
            description: value,
          };
        }

        if (field === "quantity") {
          const quantity = parseNumberInput(value);
          return {
            ...item,
            quantity,
            total: quantity * item.price,
          };
        }

        const price = parseNumberInput(value);
        return {
          ...item,
          price,
          total: item.quantity * price,
        };
      })
    );
  };

  const handleAddRoom = () => {
    if (estimateMode !== "package") return;
    setRooms((prev) => [...prev, createEmptyRoom()]);
  };

  const handleDeleteRoom = (id: string) => {
    if (estimateMode !== "package") return;
    setRooms((prev) => prev.filter((room) => room.id !== id));
  };

  const handleUpdateRoom = (
    id: string,
    field: keyof EditableRoom,
    value: string | boolean
  ) => {
    if (estimateMode !== "package") return;

    setRooms((prev) =>
      prev.map((room) => {
        if (room.id !== id) return room;
        return {
          ...room,
          [field]: value,
        };
      })
    );
  };

  const handleSelectPackage = (pkg: PackageType) => {
    setSelectedPackage(pkg);
    setAmount(getSelectedPackageAmount(pkg, packageTotals));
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

  const handleSave = async () => {
    if (!estimate || !estimateId) return;

    try {
      setSaving(true);
      setSaveMessage("");

      if (estimateMode === "custom") {
        const cleanedLineItems = lineItems.map((item) => {
          const quantity = Number(item.quantity) || 0;
          const price = Number(item.price) || 0;

          return {
            id: item.id,
            description: item.description.trim(),
            quantity,
            price,
            total: quantity * price,
          };
        });

        const updatedAmount =
          cleanedLineItems.length > 0
            ? formatCurrency(
                cleanedLineItems.reduce((sum, item) => sum + item.total, 0)
              )
            : amount.trim() || "$0.00";

        const updatedEstimate = await updateEstimate(estimateId, {
          amount: updatedAmount,
          lineItems: cleanedLineItems,
          estimate_type: "custom",
        });

        if (!updatedEstimate) {
          return;
        }

        if (mountedRef.current) {
          setEstimate(updatedEstimate);
          setEstimateMode("custom");
          setAmount(updatedEstimate.amount);
          setLineItems(mapLineItems(updatedEstimate.lineItems));
          setSaveMessage("Estimate saved successfully");
        }
      } else {
        const recalculatedTotals = recalculatePackageTotalsFromRooms(
          rooms,
          settings
        );
        const selectedAmount = getSelectedPackageAmount(
          selectedPackage,
          recalculatedTotals
        );

        const normalizedRooms: EstimateRoom[] = rooms.map((room) => ({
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
        }));

        const updatedEstimate = await updateEstimate(estimateId, {
          estimate_type: "package",
          rooms: normalizedRooms,
          selected_package: selectedPackage,
          package_totals: recalculatedTotals,
          amount: selectedAmount,
          lineItems: [],
        });

        if (!updatedEstimate) {
          return;
        }

        if (mountedRef.current) {
          setEstimate(updatedEstimate);
          setEstimateMode("package");
          setRooms(mapRooms(updatedEstimate.rooms));
          setSelectedPackage(updatedEstimate.selected_package || "package1");
          setPackageTotals(
            normalizePackageTotals(updatedEstimate.package_totals)
          );
          setAmount(updatedEstimate.amount || "$0.00");
          setSaveMessage("Package estimate saved successfully");
        }
      }

      setTimeout(() => {
        if (!mountedRef.current) return;

        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace("/(tabs)/estimates");
        }
      }, 900);
    } catch (error) {
      console.error("Error saving estimate:", error);
    } finally {
      if (mountedRef.current) {
        setSaving(false);
      }
    }
  };

  const handleSendProposal = async () => {
    if (!estimate) return;

    try {
      setSendingProposal(true);
      setSaveMessage("");

      const updatedEstimate = await updateEstimate(estimate.id, {
        status: "sent",
      } as any);

      if (updatedEstimate && mountedRef.current) {
        setEstimate(updatedEstimate);
      }

      if (mountedRef.current) {
        setSaveMessage("Proposal opened for testing");
      }

      router.push(`/proposal/${estimate.id}`);
    } catch (error) {
      console.error("Error opening proposal for testing:", error);
    } finally {
      if (mountedRef.current) {
        setSendingProposal(false);
      }
    }
  };

  const openDeleteConfirm = () => {
    if (!estimateId || deleting || saving) return;
    setDeleteErrorMessage("");
    setDeleteConfirmVisible(true);
  };

  const closeDeleteConfirm = () => {
    if (deleting) return;
    setDeleteConfirmVisible(false);
    setDeleteErrorMessage("");
  };

  const performDeleteEstimate = async () => {
    if (!estimateId) return;

    try {
      setDeleting(true);
      setDeleteErrorMessage("");

      const raw = await AsyncStorage.getItem(ESTIMATES_KEY);
      const allEstimates = raw ? JSON.parse(raw) : [];

      if (!Array.isArray(allEstimates)) {
        setDeleteErrorMessage("Stored estimates data is invalid.");
        return;
      }

      const filteredEstimates = allEstimates.filter(
        (item: any) => item?.id !== estimateId
      );

      if (filteredEstimates.length === allEstimates.length) {
        setDeleteErrorMessage("Estimate was not found, so nothing was deleted.");
        return;
      }

      await AsyncStorage.setItem(
        ESTIMATES_KEY,
        JSON.stringify(filteredEstimates)
      );

      const verifyRaw = await AsyncStorage.getItem(ESTIMATES_KEY);
      const verifyEstimates = verifyRaw ? JSON.parse(verifyRaw) : [];
      const stillExists = Array.isArray(verifyEstimates)
        ? verifyEstimates.some((item: any) => item?.id === estimateId)
        : false;

      if (stillExists) {
        setDeleteErrorMessage("Delete failed. Estimate still exists.");
        return;
      }

      if (mountedRef.current) {
        setEstimate(null);
      }

      closeDeleteConfirm();
      router.replace(`/(tabs)/estimates?refresh=${Date.now()}`);
    } catch (error) {
      console.error("Delete estimate error:", error);
      setDeleteErrorMessage("Something went wrong while deleting.");
    } finally {
      if (mountedRef.current) {
        setDeleting(false);
      }
    }
  };

  if (loading) {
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
        <Text style={{ marginTop: 16, color: "#6b7280" }}>
          Loading estimate...
        </Text>
      </SafeAreaView>
    );
  }

  if (screenError || !estimate) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: "#ffffff",
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 24,
        }}
      >
        <Text
          style={{
            color: "#111827",
            fontSize: 16,
            textAlign: "center",
            marginBottom: 10,
          }}
        >
          Unable to load estimate
        </Text>

        {!!screenError && (
          <Text
            style={{
              color: "#6b7280",
              fontSize: 14,
              textAlign: "center",
              marginBottom: 18,
            }}
          >
            {screenError}
          </Text>
        )}

        <TouchableOpacity
          onPress={handleBack}
          style={{
            backgroundColor: brandPrimary,
            borderRadius: 10,
            paddingHorizontal: 20,
            paddingVertical: 12,
          }}
        >
          <Text style={{ color: "#ffffff", fontWeight: "700" }}>
            Back to Estimates
          </Text>
        </TouchableOpacity>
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
          backgroundColor: "#ffffff",
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <TouchableOpacity
          onPress={handleBack}
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 8,
            paddingRight: 12,
          }}
        >
          <ArrowLeft size={20} color="#111827" />
          <Text
            style={{ marginLeft: 8, color: "#111827", fontWeight: "600" }}
          >
            Back
          </Text>
        </TouchableOpacity>

        <View style={{ alignItems: "center", flex: 1, marginRight: 40 }}>
          <Text style={{ fontSize: 22, fontWeight: "700", color: "#111827" }}>
            Estimate Draft
          </Text>
          <Text style={{ marginTop: 4, color: "#6b7280", fontSize: 12 }}>
            {estimateMode === "package"
              ? "Package Estimate"
              : "Custom Estimate"}
          </Text>
        </View>
      </View>

      {saveMessage ? (
        <View
          style={{
            backgroundColor: "#dcfce7",
            borderBottomWidth: 1,
            borderBottomColor: "#bbf7d0",
            paddingHorizontal: 24,
            paddingVertical: 10,
          }}
        >
          <Text style={{ color: "#166534", fontWeight: "600" }}>
            {saveMessage}
          </Text>
        </View>
      ) : null}

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 24, paddingBottom: 40 }}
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
                Estimate Details
              </Text>

              {!!legalName && (
                <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 2 }}>
                  {legalName}
                </Text>
              )}
              {!!ownerName && (
                <Text style={{ color: "#dbeafe", fontSize: 14, marginBottom: 2 }}>
                  {ownerName}
                </Text>
              )}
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
              fontSize: 18,
              fontWeight: "700",
              color: brandSecondary,
              marginBottom: 16,
            }}
          >
            Customer
          </Text>

          <View
            style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}
          >
            <User size={18} color="#6b7280" />
            <Text
              style={{
                marginLeft: 10,
                color: "#111827",
                fontSize: 16,
                fontWeight: "600",
              }}
            >
              {customer?.name || "Unknown Customer"}
            </Text>
          </View>

          <View
            style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}
          >
            <Mail size={18} color="#6b7280" />
            <Text style={{ marginLeft: 10, color: "#4b5563", flex: 1 }}>
              {getCustomerDefaultEmailLine(customer) || "No email"}
            </Text>
          </View>

          <View
            style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}
          >
            <Phone size={18} color="#6b7280" />
            <Text style={{ marginLeft: 10, color: "#4b5563", flex: 1 }}>
              {getCustomerDefaultPhoneLine(customer) || "No phone"}
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
            <MapPin size={18} color="#6b7280" style={{ marginTop: 2 }} />
            <Text style={{ marginLeft: 10, color: "#4b5563", flex: 1 }}>
              {getCustomerDefaultAddressLine(customer) || "No address"}
            </Text>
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
              fontSize: 18,
              fontWeight: "700",
              color: brandSecondary,
              marginBottom: 16,
            }}
          >
            Estimate Details
          </Text>

          <View style={{ marginBottom: 16 }}>
            <Text
              style={{
                color: "#111827",
                fontWeight: "600",
                marginBottom: 8,
              }}
            >
              Amount
            </Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder="$0.00"
              placeholderTextColor="#9ca3af"
              editable={estimateMode === "custom" && lineItems.length === 0}
              style={{
                backgroundColor:
                  estimateMode === "custom" && lineItems.length > 0
                    ? "#f9fafb"
                    : estimateMode === "package"
                    ? "#f9fafb"
                    : "#ffffff",
                borderWidth: 1,
                borderColor: "#d1d5db",
                borderRadius: 10,
                padding: 12,
                color: "#111827",
                fontSize: 16,
              }}
            />
            {estimateMode === "custom" && lineItems.length > 0 ? (
              <Text style={{ marginTop: 6, color: "#6b7280", fontSize: 12 }}>
                Amount is auto-calculated from line items.
              </Text>
            ) : null}
            {estimateMode === "package" ? (
              <Text style={{ marginTop: 6, color: "#6b7280", fontSize: 12 }}>
                Amount follows the selected package total.
              </Text>
            ) : null}
          </View>

          <View
            style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}
          >
            <FileText size={18} color="#6b7280" />
            <Text style={{ marginLeft: 10, color: "#4b5563" }}>
              Status: {estimate.status}
            </Text>
          </View>

          <Text style={{ color: "#4b5563" }}>Date: {estimate.date}</Text>

          <View
            style={{
              flexDirection: "row",
              gap: 12,
              marginTop: 18,
            }}
          >
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving || deleting || sendingProposal}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: saving
                  ? "#93c5fd"
                  : saveMessage
                  ? "#16a34a"
                  : brandPrimary,
                paddingVertical: 12,
                borderRadius: 10,
              }}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Save size={18} color="#ffffff" />
                  <Text
                    style={{
                      marginLeft: 8,
                      color: "#ffffff",
                      fontWeight: "700",
                    }}
                  >
                    {saveMessage ? "Saved" : "Save"}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSendProposal}
              disabled={sendingProposal || saving || deleting}
              style={{
                flex: 1,
                backgroundColor: sendingProposal ? "#86efac" : "#16a34a",
                paddingVertical: 12,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {sendingProposal ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                  Test Proposal
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={openDeleteConfirm}
              disabled={deleting || saving || sendingProposal}
              style={{
                backgroundColor: deleting ? "#fca5a5" : "#dc2626",
                paddingHorizontal: 18,
                paddingVertical: 12,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {deleting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                  Delete
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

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
                fontSize: 18,
                fontWeight: "700",
                color: brandSecondary,
                marginBottom: 10,
              }}
            >
              Estimate Notes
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

        {estimateMode === "package" ? (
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
                  fontSize: 18,
                  fontWeight: "700",
                  color: brandSecondary,
                  marginBottom: 16,
                }}
              >
                Packages
              </Text>

              <View style={{ gap: 10 }}>
                {(["package1", "package2", "package3"] as PackageType[]).map(
                  (pkg) => {
                    const isSelected = selectedPackage === pkg;
                    return (
                      <TouchableOpacity
                        key={pkg}
                        onPress={() => handleSelectPackage(pkg)}
                        style={{
                          borderWidth: 1,
                          borderColor: isSelected ? brandPrimary : "#d1d5db",
                          backgroundColor: isSelected ? "#eff6ff" : "#ffffff",
                          borderRadius: 12,
                          padding: 14,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <Text
                            style={{
                              color: isSelected ? brandPrimary : "#111827",
                              fontWeight: "700",
                              fontSize: 16,
                            }}
                          >
                            {PACKAGE_LABELS[pkg]}
                          </Text>
                          <Text
                            style={{
                              color: isSelected ? brandPrimary : "#111827",
                              fontWeight: "700",
                              fontSize: 16,
                            }}
                          >
                            {packageTotals[pkg]}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  }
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
                    fontSize: 18,
                    fontWeight: "700",
                    color: brandSecondary,
                  }}
                >
                  Rooms
                </Text>

                <TouchableOpacity
                  onPress={handleAddRoom}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: brandPrimary,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 10,
                  }}
                >
                  <Plus size={16} color="#ffffff" />
                  <Text
                    style={{
                      marginLeft: 6,
                      color: "#ffffff",
                      fontWeight: "700",
                    }}
                  >
                    Add Room
                  </Text>
                </TouchableOpacity>
              </View>

              {rooms.length === 0 ? (
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#e5e7eb",
                    borderStyle: "dashed",
                    borderRadius: 12,
                    padding: 16,
                  }}
                >
                  <Text style={{ color: "#6b7280" }}>
                    No rooms yet. Tap "Add Room" to create one.
                  </Text>
                </View>
              ) : (
                rooms.map((room, index) => {
                  const metrics = calculateRoomMetrics(room, settings);
                  const roomTotal = calculatePackageRoomPrice(
                    room,
                    selectedPackage,
                    settings
                  );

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

                        <TouchableOpacity
                          onPress={() => handleDeleteRoom(room.id)}
                          style={{
                            padding: 6,
                            borderRadius: 8,
                            backgroundColor: "#fee2e2",
                          }}
                        >
                          <Trash2 size={16} color="#dc2626" />
                        </TouchableOpacity>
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
                          placeholder="Bedroom, Living Room, Kitchen..."
                          placeholderTextColor="#9ca3af"
                          style={{
                            backgroundColor: "#ffffff",
                            borderWidth: 1,
                            borderColor: "#d1d5db",
                            borderRadius: 10,
                            padding: 12,
                            color: "#111827",
                            fontSize: 16,
                          }}
                        />
                      </View>

                      <View
                        style={{
                          flexDirection: "row",
                          gap: 12,
                          marginBottom: 12,
                        }}
                      >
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
                              fontSize: 16,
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
                              fontSize: 16,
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
                              fontSize: 16,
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

                        <View
                          style={{
                            flexDirection: "row",
                            gap: 12,
                            marginBottom: 10,
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text
                              style={{
                                color: "#111827",
                                fontWeight: "600",
                                marginBottom: 8,
                              }}
                            >
                              Swing
                            </Text>
                            <TextInput
                              value={room.swingDoors}
                              onChangeText={(value) =>
                                handleUpdateRoom(room.id, "swingDoors", value)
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
                              Bifold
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
                              Pocket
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

                          <View style={{ flex: 1 }}>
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
                          Package 3 Options
                        </Text>

                        {renderBooleanToggle(
                          "Include Doors",
                          room.includeDoors,
                          () =>
                            handleUpdateRoom(
                              room.id,
                              "includeDoors",
                              !room.includeDoors
                            )
                        )}

                        {renderBooleanToggle(
                          "Include Windows",
                          room.includeWindows,
                          () =>
                            handleUpdateRoom(
                              room.id,
                              "includeWindows",
                              !room.includeWindows
                            )
                        )}

                        {renderBooleanToggle(
                          "Include Baseboards",
                          room.includeBaseboards,
                          () =>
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
                          borderRadius: 12,
                          padding: 12,
                        }}
                      >
                        <Text
                          style={{
                            color: "#111827",
                            fontWeight: "700",
                            marginBottom: 8,
                          }}
                        >
                          Room Metrics
                        </Text>

                        <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                          Wall Area: {metrics.wallArea.toFixed(2)} sq ft
                        </Text>
                        <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                          Ceiling Area: {metrics.ceilingArea.toFixed(2)} sq ft
                        </Text>
                        <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                          Swing Doors: {metrics.swingDoors}
                        </Text>
                        <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                          Bifold Doors: {metrics.bifoldDoors}
                        </Text>
                        <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                          Pocket Doors: {metrics.pocketDoors}
                        </Text>
                        <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                          Windows: {metrics.windows}
                        </Text>
                        <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                          Baseboards: {metrics.baseboardLf.toFixed(2)} lf
                        </Text>
                        <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                          Crown Molding: {metrics.crownMoldingLf.toFixed(2)} lf
                        </Text>
                        {settings.deduct_openings_from_walls ? (
                          <Text style={{ color: "#4b5563", marginBottom: 4 }}>
                            Opening Deduction:{" "}
                            {metrics.openingDeduction.toFixed(2)} sq ft
                          </Text>
                        ) : null}
                        <Text
                          style={{
                            color: "#111827",
                            fontWeight: "700",
                            marginTop: 6,
                          }}
                        >
                          {PACKAGE_LABELS[selectedPackage]} Total:{" "}
                          {formatCurrency(roomTotal)}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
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
                  fontSize: 18,
                  fontWeight: "700",
                  color: brandSecondary,
                }}
              >
                Line Items
              </Text>

              <TouchableOpacity
                onPress={handleAddLineItem}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: brandPrimary,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 10,
                }}
              >
                <Plus size={16} color="#ffffff" />
                <Text
                  style={{
                    marginLeft: 6,
                    color: "#ffffff",
                    fontWeight: "700",
                  }}
                >
                  Add Line Item
                </Text>
              </TouchableOpacity>
            </View>

            {lineItems.length === 0 ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: "#e5e7eb",
                  borderStyle: "dashed",
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <Text style={{ color: "#6b7280", marginBottom: 10 }}>
                  No line items yet.
                </Text>
                <Text style={{ color: "#6b7280" }}>
                  You can enter a manual amount above or add line items here.
                </Text>
              </View>
            ) : (
              <>
                {lineItems.map((item, index) => (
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

                      <TouchableOpacity
                        onPress={() => handleDeleteLineItem(item.id)}
                        style={{
                          padding: 6,
                          borderRadius: 8,
                          backgroundColor: "#fee2e2",
                        }}
                      >
                        <Trash2 size={16} color="#dc2626" />
                      </TouchableOpacity>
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
                          handleUpdateLineItem(item.id, "description", value)
                        }
                        placeholder="Paint walls, patch drywall, etc."
                        placeholderTextColor="#9ca3af"
                        style={{
                          backgroundColor: "#ffffff",
                          borderWidth: 1,
                          borderColor: "#d1d5db",
                          borderRadius: 10,
                          padding: 12,
                          color: "#111827",
                          fontSize: 16,
                        }}
                      />
                    </View>

                    <View style={{ flexDirection: "row", gap: 12 }}>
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
                            handleUpdateLineItem(item.id, "quantity", value)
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
                          value={String(item.price)}
                          onChangeText={(value) =>
                            handleUpdateLineItem(item.id, "price", value)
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
                          Total
                        </Text>
                        <View
                          style={{
                            backgroundColor: "#f3f4f6",
                            borderWidth: 1,
                            borderColor: "#d1d5db",
                            borderRadius: 10,
                            padding: 12,
                          }}
                        >
                          <Text
                            style={{ color: "#111827", fontWeight: "700" }}
                          >
                            {formatCurrency(item.total)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                ))}

                <View
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: "#e5e7eb",
                    paddingTop: 12,
                    marginTop: 4,
                  }}
                >
                  <Text
                    style={{
                      color: "#111827",
                      fontWeight: "700",
                      fontSize: 16,
                    }}
                  >
                    Line Item Total: {formatCurrency(lineItemsTotal)}
                  </Text>
                </View>
              </>
            )}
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
            {amount || "$0.00"}
          </Text>
          <Text style={{ color: "#6b7280", marginTop: 8 }}>
            {estimateMode === "package"
              ? `${PACKAGE_LABELS[selectedPackage]} with ${rooms.length} room(s)`
              : `${lineItems.length} line item(s)`}
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={deleteConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteConfirm}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.4)",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 420,
              backgroundColor: "#ffffff",
              borderRadius: 16,
              padding: 20,
            }}
          >
            <Text
              style={{
                color: "#111827",
                fontSize: 18,
                fontWeight: "700",
                marginBottom: 8,
              }}
            >
              Delete Estimate
            </Text>

            <Text style={{ color: "#4b5563", marginBottom: 8 }}>
              Are you sure you want to delete this estimate? This cannot be
              undone.
            </Text>

            <Text style={{ color: "#6b7280", marginBottom: 14 }}>
              Estimate ID: {estimateId}
            </Text>

            {deleteErrorMessage ? (
              <View
                style={{
                  backgroundColor: "#fef2f2",
                  borderWidth: 1,
                  borderColor: "#fecaca",
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 14,
                }}
              >
                <Text style={{ color: "#b91c1c" }}>{deleteErrorMessage}</Text>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", gap: 12 }}>
              <TouchableOpacity
                onPress={closeDeleteConfirm}
                disabled={deleting}
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: "#d1d5db",
                  borderRadius: 10,
                  paddingVertical: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#ffffff",
                }}
              >
                <Text style={{ color: "#111827", fontWeight: "700" }}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={performDeleteEstimate}
                disabled={deleting}
                style={{
                  flex: 1,
                  borderRadius: 10,
                  paddingVertical: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: deleting ? "#fca5a5" : "#dc2626",
                }}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={{ color: "#ffffff", fontWeight: "700" }}>
                    Delete
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}