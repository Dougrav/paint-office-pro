import { vars } from "nativewind";

export interface ThemeFonts {
  heading: {
    family: string;
    weights: Record<string, string>;
  };
  body: {
    family: string;
    weights: Record<string, string>;
  };
  mono: {
    family: string;
    weights: Record<string, string>;
  };
}

export const themeFonts: ThemeFonts = {
  heading: {
    family: 'Inter',
    weights: {
      normal: 'Inter_400Regular',
      medium: 'Inter_500Medium',
      semibold: 'Inter_600SemiBold',
      bold: 'Inter_700Bold',
    },
  },
  body: {
    family: 'Inter',
    weights: {
      normal: 'Inter_400Regular',
      medium: 'Inter_500Medium',
      semibold: 'Inter_600SemiBold',
    },
  },
  mono: {
    family: 'JetBrainsMono',
    weights: {
      normal: 'JetBrainsMono_400Regular',
      medium: 'JetBrainsMono_500Medium',
    },
  },
};

// "Contractor Blue" Theme - Professional, Trustworthy, Clean
export const lightTheme = vars({
  "--radius": "12",

  "--background": "255 255 255",
  "--foreground": "15 23 42", // Slate 900

  "--card": "255 255 255",
  "--card-foreground": "15 23 42",

  "--popover": "255 255 255",
  "--popover-foreground": "15 23 42",

  "--primary": "79 70 229", // Indigo 600 - Professional Blue
  "--primary-foreground": "255 255 255",

  "--secondary": "241 245 249", // Slate 100
  "--secondary-foreground": "15 23 42",

  "--muted": "248 250 252", // Slate 50
  "--muted-foreground": "100 116 139", // Slate 500

  "--accent": "224 231 255", // Indigo 100
  "--accent-foreground": "30 27 75",

  "--destructive": "220 38 38",
  "--border": "226 232 240", // Slate 200
  "--input": "241 245 249",
  "--ring": "79 70 229",

  "--chart-1": "79 70 229",
  "--chart-2": "59 130 246",
  "--chart-3": "16 185 129",
  "--chart-4": "245 158 11",
  "--chart-5": "239 68 68",

  "--sidebar": "250 250 255",
  "--sidebar-foreground": "15 23 42",
  "--sidebar-primary": "79 70 229",
  "--sidebar-primary-foreground": "255 255 255",
  "--sidebar-accent": "241 245 249",
  "--sidebar-accent-foreground": "15 23 42",
  "--sidebar-border": "226 232 240",
  "--sidebar-ring": "79 70 229",
});

export const darkTheme = vars({
  "--radius": "12",

  "--background": "15 23 42", // Slate 900
  "--foreground": "248 250 252", // Slate 50

  "--card": "30 41 59", // Slate 800
  "--card-foreground": "248 250 252",

  "--popover": "30 41 59",
  "--popover-foreground": "248 250 252",

  "--primary": "99 102 241", // Indigo 500
  "--primary-foreground": "255 255 255",

  "--secondary": "51 65 85", // Slate 700
  "--secondary-foreground": "248 250 252",

  "--muted": "51 65 85",
  "--muted-foreground": "148 163 184", // Slate 400

  "--accent": "30 41 59",
  "--accent-foreground": "248 250 252",

  "--destructive": "248 113 113",
  "--border": "51 65 85",
  "--input": "51 65 85",
  "--ring": "99 102 241",

  "--chart-1": "99 102 241",
  "--chart-2": "59 130 246",
  "--chart-3": "16 185 129",
  "--chart-4": "245 158 11",
  "--chart-5": "239 68 68",

  "--sidebar": "15 23 42",
  "--sidebar-foreground": "248 250 252",
  "--sidebar-primary": "99 102 241",
  "--sidebar-primary-foreground": "255 255 255",
  "--sidebar-accent": "30 41 59",
  "--sidebar-accent-foreground": "248 250 252",
  "--sidebar-border": "51 65 85",
  "--sidebar-ring": "99 102 241",
});