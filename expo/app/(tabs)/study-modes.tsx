import * as Linking from "expo-linking";
import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BrainCircuit, Headphones, MoonStar, Sparkles, Target, Zap } from "lucide-react-native";

import { useStudy } from "@/providers/study-provider";
import type { StudyMode } from "@/types/study";

export { ErrorBoundary } from "expo-router";

const MODE_OPTIONS: Array<{
  value: StudyMode;
  title: string;
  icon: "auto" | "late" | "energy" | "deep" | "calm" | "balanced" | "interview";
  description: string;
  accent: string;
}> = [
  { value: "auto", title: "Auto", icon: "auto", description: "AI picks the best mode from workload, time, and dates.", accent: "#89C2FF" },
  { value: "late-night-focus", title: "Late-night Focus", icon: "late", description: "Lower stimulation, darker tones, and lighter mental load.", accent: "#A891FF" },
  { value: "high-energy-boost", title: "High-energy Boost", icon: "energy", description: "Fast-paced sprints and energetic study momentum.", accent: "#FFB45C" },
  { value: "deep-focus", title: "Deep Focus", icon: "deep", description: "Hide the noise and stay locked on demanding work.", accent: "#6BE39A" },
  { value: "calm-prep", title: "Calm Prep", icon: "calm", description: "Gentle revision, reading, and steady exam prep.", accent: "#7EC8FF" },
  { value: "balanced-groove", title: "Balanced Groove", icon: "balanced", description: "A stable mix of hard tasks, breaks, and consistency.", accent: "#F49AB5" },
  { value: "interview-mode", title: "Interview Mode", icon: "interview", description: "DSA, aptitude, mock interviews, and HR prep take over.", accent: "#FF8B8B" },
];

function ModeIcon({ icon, color }: { icon: string; color: string }) {
  if (icon === "auto") {
    return <BrainCircuit color={color} size={18} />;
  }
  if (icon === "late") {
    return <MoonStar color={color} size={18} />;
  }
  if (icon === "energy") {
    return <Zap color={color} size={18} />;
  }
  if (icon === "deep") {
    return <Target color={color} size={18} />;
  }
  if (icon === "interview") {
    return <Sparkles color={color} size={18} />;
  }
  return <Headphones color={color} size={18} />;
}

export default function StudyModesScreen() {
  const {
    resolvedMode,
    selectedMode,
    setMode,
    modeMeta,
    modeReason,
    playlists,
    focusMode,
    toggleFocusMode,
    plannerConfig,
  } = useStudy();

  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    }).start();
  }, [fade, resolvedMode]);

  const activeOption = useMemo(() => MODE_OPTIONS.find((option) => option.value === resolvedMode) ?? MODE_OPTIONS[0], [resolvedMode]);
  const backgroundTone = useMemo(() => {
    if (resolvedMode === "late-night-focus") {
      return "#050B16";
    }
    if (resolvedMode === "high-energy-boost") {
      return "#10131B";
    }
    if (resolvedMode === "deep-focus") {
      return "#06140E";
    }
    if (resolvedMode === "interview-mode") {
      return "#180B0B";
    }
    return "#07111F";
  }, [resolvedMode]);

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.safeArea, { backgroundColor: backgroundTone }]}>
      <Animated.ScrollView style={{ opacity: fade }} contentContainerStyle={[styles.content, { backgroundColor: backgroundTone }]} testID="study-modes-scroll">
        <View style={[styles.hero, { borderColor: activeOption.accent }]}> 
          <Text style={styles.heroEyebrow}>Detected Vibe</Text>
          <Text style={styles.heroTitle}>{modeMeta.vibeTitle}</Text>
          <Text style={styles.heroSubtitle}>{modeMeta.banner}</Text>
          <View style={styles.heroReasonPill}>
            <Sparkles color={activeOption.accent} size={14} />
            <Text style={styles.heroReasonText}>{modeReason}</Text>
          </View>
          <Text style={styles.heroFootnote}>Interview target: {plannerConfig.interviewDateISO ? new Date(plannerConfig.interviewDateISO).toLocaleString() : "Not set"}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose mode</Text>
          <View style={styles.modeGrid}>
            {MODE_OPTIONS.map((option) => {
              const isActive = selectedMode === option.value || (selectedMode === "auto" && resolvedMode === option.value);
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setMode(option.value)}
                  style={[styles.modeCard, isActive ? { borderColor: option.accent, shadowColor: option.accent } : null]}
                  testID={`study-mode-${option.value}`}
                >
                  <View style={[styles.modeIconWrap, { backgroundColor: `${option.accent}22` }]}> 
                    <ModeIcon icon={option.icon} color={option.accent} />
                  </View>
                  <Text style={styles.modeTitle}>{option.title}</Text>
                  <Text style={styles.modeText}>{option.description}</Text>
                  {isActive ? <View style={[styles.activePill, { backgroundColor: option.accent }]}><Text style={styles.activePillText}>ACTIVE</Text></View> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Behavior preview</Text>
          <View style={styles.behaviorCard}>
            <View style={styles.behaviorRow}><Text style={styles.behaviorLabel}>Recommendations</Text><Text style={styles.behaviorValue}>{modeMeta.message}</Text></View>
            <View style={styles.behaviorRow}><Text style={styles.behaviorLabel}>Focus behavior</Text><Text style={styles.behaviorValue}>{focusMode ? "Focus mode is ON" : "Focus mode is available"}</Text></View>
            <View style={styles.behaviorRow}><Text style={styles.behaviorLabel}>Best fit</Text><Text style={styles.behaviorValue}>{resolvedMode === "interview-mode" ? "Coding, mock rounds, and aptitude" : resolvedMode === "deep-focus" ? "Long uninterrupted work" : resolvedMode === "calm-prep" ? "Revision and reading" : "Balanced study flow"}</Text></View>
            <Pressable onPress={toggleFocusMode} style={styles.toggleButton} testID="study-mode-focus-toggle">
              <Text style={styles.toggleButtonText}>{focusMode ? "Disable focus mode" : "Enable focus mode"}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Playlists tuned for this moment</Text>
          <View style={styles.playlistStack}>
            {playlists.map((playlist) => (
              <View key={playlist.id} style={[styles.playlistCard, { borderColor: `${playlist.accent}55` }]}> 
                <View style={[styles.playlistAccent, { backgroundColor: playlist.accent }]} />
                <View style={styles.playlistCopy}>
                  <Text style={styles.playlistTitle}>{playlist.service}</Text>
                  <Text style={styles.playlistText}>{playlist.subtitle}</Text>
                </View>
                <Pressable onPress={() => void Linking.openURL(playlist.url)} style={styles.openButton} testID={`playlist-open-${playlist.id}`}>
                  <Text style={styles.openButtonText}>OPEN</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: { padding: 18, gap: 16 },
  hero: { borderRadius: 28, borderWidth: 1, backgroundColor: "#0D1828", padding: 18, gap: 10, shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  heroEyebrow: { color: "#8AA2BF", fontSize: 12, fontWeight: "700" as const, textTransform: "uppercase" as const },
  heroTitle: { color: "#F5F8FC", fontSize: 30, fontWeight: "800" as const },
  heroSubtitle: { color: "#D8E4F5", lineHeight: 22 },
  heroReasonPill: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, backgroundColor: "#101A2A", paddingHorizontal: 12, paddingVertical: 10, alignSelf: "flex-start" },
  heroReasonText: { color: "#E7F1FF", fontWeight: "700" as const },
  heroFootnote: { color: "#7E94B2", fontSize: 12 },
  section: { gap: 12 },
  sectionTitle: { color: "#F5F8FC", fontSize: 20, fontWeight: "800" as const },
  modeGrid: { gap: 10 },
  modeCard: { borderRadius: 22, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0D1828", padding: 14, gap: 10, shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  modeIconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  modeTitle: { color: "#F5F8FC", fontSize: 17, fontWeight: "800" as const },
  modeText: { color: "#95AACC", lineHeight: 20 },
  activePill: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  activePillText: { color: "#08101D", fontSize: 11, fontWeight: "800" as const },
  behaviorCard: { borderRadius: 24, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0D1828", padding: 16, gap: 14 },
  behaviorRow: { gap: 6 },
  behaviorLabel: { color: "#8AA2BF", fontSize: 12, fontWeight: "700" as const, textTransform: "uppercase" as const },
  behaviorValue: { color: "#D8E4F5", lineHeight: 21 },
  toggleButton: { alignSelf: "flex-start", borderRadius: 14, backgroundColor: "#89C2FF", paddingHorizontal: 14, paddingVertical: 12 },
  toggleButtonText: { color: "#08101D", fontWeight: "800" as const },
  playlistStack: { gap: 10 },
  playlistCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 20, borderWidth: 1, backgroundColor: "#0D1828", padding: 14 },
  playlistAccent: { width: 12, height: 48, borderRadius: 999 },
  playlistCopy: { flex: 1, gap: 4 },
  playlistTitle: { color: "#F5F8FC", fontWeight: "800" as const },
  playlistText: { color: "#8AA2BF", fontSize: 12 },
  openButton: { borderRadius: 12, backgroundColor: "#101A2A", paddingHorizontal: 12, paddingVertical: 10 },
  openButtonText: { color: "#DCE7F8", fontWeight: "800" as const, fontSize: 12 },
});
