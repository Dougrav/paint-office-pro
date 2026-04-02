import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCurrentCompanyId } from "./customers";

const ESTIMATING_SETTINGS_KEY = "@app_estimating_settings";

export type EstimatingSettings = {
  // Labor Rates
  wall_rate_per_sqft: number;
  ceiling_rate_per_sqft: number;

  swing_door_rate_each: number;
  bifold_door_rate_each: number;
  pocket_door_rate_each: number;
  window_rate_each: number;

  baseboard_rate_per_lf: number;
  crown_molding_rate_per_lf: number;
  window_casing_rate_each: number;
  door_casing_rate_each: number;

  // Paint Costs
  wall_paint_cost_per_gallon: number;
  ceiling_paint_cost_per_gallon: number;
  door_paint_cost_per_quart: number;
  window_paint_cost_per_quart: number;
  trim_paint_cost_per_quart: number;

  // Coverage Rates
  wall_coverage_per_gallon: number;
  ceiling_coverage_per_gallon: number;
  door_coverage_per_quart: number;
  window_coverage_per_quart: number;
  trim_coverage_per_quart: number;

  // Opening Deductions
  deduct_openings_from_walls: boolean;
  swing_door_deduction_sqft: number;
  bifold_door_deduction_sqft: number;
  pocket_door_deduction_sqft: number;
  window_deduction_sqft: number;
};

export const getDefaultEstimatingSettings = (): EstimatingSettings => ({
  // Labor Rates
  wall_rate_per_sqft: 0.85,
  ceiling_rate_per_sqft: 0.55,

  swing_door_rate_each: 18,
  bifold_door_rate_each: 22,
  pocket_door_rate_each: 25,
  window_rate_each: 10,

  baseboard_rate_per_lf: 1.5,
  crown_molding_rate_per_lf: 2.5,
  window_casing_rate_each: 12,
  door_casing_rate_each: 15,

  // Paint Costs
  wall_paint_cost_per_gallon: 40,
  ceiling_paint_cost_per_gallon: 40,
  door_paint_cost_per_quart: 15,
  window_paint_cost_per_quart: 15,
  trim_paint_cost_per_quart: 15,

  // Coverage Rates
  wall_coverage_per_gallon: 350,
  ceiling_coverage_per_gallon: 350,
  door_coverage_per_quart: 87.5,
  window_coverage_per_quart: 87.5,
  trim_coverage_per_quart: 100,

  // Opening Deductions
  deduct_openings_from_walls: true,
  swing_door_deduction_sqft: 21,
  bifold_door_deduction_sqft: 18,
  pocket_door_deduction_sqft: 20,
  window_deduction_sqft: 15,
});

export const loadEstimatingSettings = async (): Promise<EstimatingSettings> => {
  try {
    const companyId = await getCurrentCompanyId();
    if (!companyId) {
      return getDefaultEstimatingSettings();
    }

    const data = await AsyncStorage.getItem(ESTIMATING_SETTINGS_KEY);
    if (!data) {
      return getDefaultEstimatingSettings();
    }

    const allSettings: Record<string, Partial<EstimatingSettings>> =
      JSON.parse(data);
    const companySettings = allSettings[companyId];

    if (!companySettings) {
      return getDefaultEstimatingSettings();
    }

    const defaults = getDefaultEstimatingSettings();
    return {
      ...defaults,
      ...companySettings,
    };
  } catch (error) {
    console.error("Error loading estimating settings:", error);
    return getDefaultEstimatingSettings();
  }
};

export const saveEstimatingSettings = async (
  settings: EstimatingSettings
): Promise<void> => {
  try {
    const companyId = await getCurrentCompanyId();
    if (!companyId) {
      throw new Error("No company ID found");
    }

    const data = await AsyncStorage.getItem(ESTIMATING_SETTINGS_KEY);
    const allSettings: Record<string, EstimatingSettings> = data
      ? JSON.parse(data)
      : {};

    allSettings[companyId] = {
      ...getDefaultEstimatingSettings(),
      ...settings,
    };

    await AsyncStorage.setItem(
      ESTIMATING_SETTINGS_KEY,
      JSON.stringify(allSettings)
    );
  } catch (error) {
    console.error("Error saving estimating settings:", error);
    throw error;
  }
};