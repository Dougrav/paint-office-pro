import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link, useRouter } from "expo-router";
import { useAuthContext } from "@/contexts/AuthContext";

function getRouteForRole(role: string | null) {
  switch (role) {
    case "owner":
      return "/";
    case "office":
      return "/";
    case "estimator":
      return "/";
    case "employee":
      return "/";
    case "subcontractor":
      return "/";
    default:
      return "/";
  }
}

export default function LoginScreen() {
  const router = useRouter();
  const { isReady, isSignedIn, role, signIn } = useAuthContext();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isReady) return;

    if (isSignedIn) {
      router.replace(getRouteForRole(role) as any);
    }
  }, [isReady, isSignedIn, role, router]);

  const canSubmit = email.trim().length > 0 && password.trim().length > 0 && !submitting;

  const handleLogin = async () => {
    if (!email.trim()) {
      Alert.alert("Missing email", "Please enter your email address.");
      return;
    }

    if (!password.trim()) {
      Alert.alert("Missing password", "Please enter your password.");
      return;
    }

    try {
      setSubmitting(true);

      const result = await signIn({
        email: email.trim(),
        password: password.trim(),
      });

      if (!result.ok) {
        Alert.alert("Sign in failed", result.error || "Could not sign in.");
        return;
      }

      router.replace("/" as any);
    } catch (error) {
      console.error("Login error:", error);
      Alert.alert("Error", "Something went wrong while signing in.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isReady) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#111827" />
          <Text style={styles.loadingText}>Loading Paint Office Pro...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandWrap}>
            <View style={styles.logoCircle}>
              <Text style={styles.logoText}>PO</Text>
            </View>
            <Text style={styles.title}>Sign in</Text>
            <Text style={styles.subtitle}>
              Access your company workspace and dashboard.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@company.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <Pressable
              style={[styles.primaryButton, !canSubmit && styles.primaryButtonDisabled]}
              disabled={!canSubmit}
              onPress={handleLogin}
            >
              <Text style={styles.primaryButtonText}>
                {submitting ? "Signing In..." : "Sign In"}
              </Text>
            </Pressable>
          </View>

          <View style={styles.footerCard}>
            <Text style={styles.footerTitle}>New company?</Text>
            <Text style={styles.footerText}>
              Create the owner account for your company first.
            </Text>

            <Link href="/(auth)/register" asChild>
              <Pressable style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>Create Owner Account</Text>
              </Pressable>
            </Link>
          </View>

          <View style={styles.footerCard}>
            <Text style={styles.footerTitle}>Got invited by an owner?</Text>
            <Text style={styles.footerText}>
              Accept your invite and create your password.
            </Text>

            <Link href="/(auth)/accept-invite" asChild>
              <Pressable style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>Accept Invite</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  flex: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: "600",
    color: "#475569",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  brandWrap: {
    paddingTop: 18,
    paddingBottom: 18,
    alignItems: "center",
  },
  logoCircle: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  logoText: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: "#64748B",
    textAlign: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: "#0F172A",
  },
  primaryButton: {
    marginTop: 18,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonDisabled: {
    backgroundColor: "#94A3B8",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  footerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 14,
  },
  footerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  footerText: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: "#64748B",
  },
  secondaryButton: {
    marginTop: 14,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
});