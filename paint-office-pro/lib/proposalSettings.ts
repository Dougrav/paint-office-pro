import AsyncStorage from "@react-native-async-storage/async-storage";

export type ProposalSettings = {
  thankYouHeading: string;
  thankYouBody: string;
  thankYouFollowUp: string;
};

const PROPOSAL_SETTINGS_STORAGE_KEY = "proposal_settings";

export const defaultProposalSettings: ProposalSettings = {
  thankYouHeading: "Thank You for Your Business!",
  thankYouBody:
    "Thank you for accepting the {packageName} package.",
  thankYouFollowUp:
    "A member of our team will contact you soon to schedule your project.",
};

function sanitizeProposalSettings(
  value: Partial<ProposalSettings> | null | undefined
): ProposalSettings {
  return {
    thankYouHeading:
      typeof value?.thankYouHeading === "string" &&
      value.thankYouHeading.trim()
        ? value.thankYouHeading
        : defaultProposalSettings.thankYouHeading,

    thankYouBody:
      typeof value?.thankYouBody === "string" && value.thankYouBody.trim()
        ? value.thankYouBody
        : defaultProposalSettings.thankYouBody,

    thankYouFollowUp:
      typeof value?.thankYouFollowUp === "string" &&
      value.thankYouFollowUp.trim()
        ? value.thankYouFollowUp
        : defaultProposalSettings.thankYouFollowUp,
  };
}

export async function loadProposalSettings(): Promise<ProposalSettings> {
  try {
    const raw = await AsyncStorage.getItem(PROPOSAL_SETTINGS_STORAGE_KEY);

    if (!raw) {
      return defaultProposalSettings;
    }

    const parsed = JSON.parse(raw);
    return sanitizeProposalSettings(parsed);
  } catch (error) {
    console.error("Error loading proposal settings:", error);
    return defaultProposalSettings;
  }
}

export async function saveProposalSettings(
  settings: ProposalSettings
): Promise<void> {
  try {
    const sanitized = sanitizeProposalSettings(settings);

    await AsyncStorage.setItem(
      PROPOSAL_SETTINGS_STORAGE_KEY,
      JSON.stringify(sanitized)
    );
  } catch (error) {
    console.error("Error saving proposal settings:", error);
    throw error;
  }
}