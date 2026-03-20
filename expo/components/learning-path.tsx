import React, { useEffect, useRef } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BookOpen, Check, Lock, Star, Zap, Trophy } from "lucide-react-native";
import { useTheme } from "@/providers/theme-provider";
import type { UnitItem, LessonItem } from "@/types/study";

export type { UnitItem, LessonItem };

export function LearningPath({
  units,
  onLessonPress,
}: {
  units: UnitItem[];
  onLessonPress: (lesson: LessonItem, isLocked: boolean) => void;
}) {
  const { colors, theme } = useTheme();
  let isLockedSequence = false;

  // Bounce and Pulse animations
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: -8, duration: 600, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.25, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // Calculate total XP for a unit
  const getUnitXP = (unit: UnitItem) => {
    const earned = unit.lessons.filter(l => l.completed).reduce((sum, l) => sum + (l.xpReward || 50), 0);
    const total = unit.lessons.reduce((sum, l) => sum + (l.xpReward || 50), 0);
    return { earned, total };
  };

  const getUnitProgress = (unit: UnitItem) => {
    const done = unit.lessons.filter(l => l.completed).length;
    return Math.round((done / Math.max(unit.lessons.length, 1)) * 100);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {units.map((unitObj, unitIndex) => {
        const unitXP = getUnitXP(unitObj);
        const unitProgress = getUnitProgress(unitObj);

        return (
          <View key={unitObj.id || unitIndex} style={styles.unitContainer}>
            {/* Unit Header with progress */}
            <View style={[styles.unitHeader, { backgroundColor: theme === "light" ? "#58CC02" : "#46A302" }]}>
              <View style={styles.unitHeaderTop}>
                <View>
                  <Text style={styles.unitSub}>SECTION {unitIndex + 1}</Text>
                  <Text style={styles.unitTitle}>{unitObj.unit}</Text>
                </View>
                <View style={styles.unitXPBadge}>
                  <Trophy color="#FFD700" size={14} />
                  <Text style={styles.unitXPText}>{unitXP.earned}/{unitXP.total} XP</Text>
                </View>
              </View>
              {/* Progress bar */}
              <View style={styles.unitProgressTrack}>
                <View style={[styles.unitProgressFill, { width: `${unitProgress}%` }]} />
              </View>
              <Text style={styles.unitProgressLabel}>{unitProgress}% complete · {unitObj.lessons.filter(l => l.completed).length}/{unitObj.lessons.length} lessons</Text>
            </View>

            {/* Zig-Zag Path Nodes */}
            <View style={styles.pathNodesWrapper}>
              {unitObj.lessons.map((lesson, lessonIndex) => {
                const prevCompleted = lessonIndex === 0 && unitIndex === 0
                  ? true
                  : (lessonIndex === 0
                    ? units[unitIndex - 1]?.lessons[units[unitIndex - 1].lessons.length - 1]?.completed
                    : unitObj.lessons[lessonIndex - 1]?.completed);

                if (!prevCompleted) {
                  isLockedSequence = true;
                }
                const isCurrent = !lesson.completed && !isLockedSequence;
                const locked = isLockedSequence && !lesson.completed;

                const offset = Math.sin(lessonIndex * 0.9) * 65;

                // Difficulty color
                const diffColors: Record<string, string> = {
                  easy: "#58CC02",
                  medium: "#1CB0F6",
                  hard: "#FF4B4B",
                  revision: "#CE82FF",
                };
                const diffColor = diffColors[lesson.difficulty] || "#1CB0F6";

                return (
                  <View key={lesson.id || lessonIndex} style={[styles.nodeContainer, { transform: [{ translateX: offset }] }]}>
                    {/* Connector line from previous node */}
                    {lessonIndex > 0 && (
                      <View style={[styles.connectorLine, {
                        backgroundColor: unitObj.lessons[lessonIndex - 1]?.completed ? "#58CC02" : theme === "light" ? "#E5E5E5" : "#1A2B40"
                      }]} />
                    )}

                    {isCurrent && (
                      <View style={styles.tooltipBox}>
                        <Text style={styles.tooltipText}>START</Text>
                        <View style={styles.tooltipArrow} />
                      </View>
                    )}

                    {isCurrent && (
                      <Animated.View 
                        style={[
                          styles.targetGlow, 
                          { 
                            transform: [{ scale: pulseAnim }], 
                            opacity: pulseAnim.interpolate({ inputRange: [1, 1.25], outputRange: [0.6, 0] }) 
                          }
                        ]} 
                      />
                    )}

                    {isCurrent && <View style={styles.currentRing} />}

                    <Animated.View style={isCurrent ? { transform: [{ scale: bounceAnim }] } : undefined}>
                      <Pressable
                        onPress={() => onLessonPress(lesson, locked)}
                        style={[
                          styles.nodeBlob,
                          lesson.completed ? styles.nodeCompleted : isCurrent ? styles.nodeCurrent : styles.nodeLocked,
                          { backgroundColor: lesson.completed ? "#58CC02" : isCurrent ? "#1CB0F6" : theme === "light" ? "#E5E5E5" : "#2A3B54" },
                          { borderBottomColor: lesson.completed ? "#46A302" : isCurrent ? "#1899D6" : theme === "light" ? "#CECECE" : "#1A2B40" }
                        ]}
                      >
                        {lesson.completed && <Check color="#fff" size={32} strokeWidth={3} />}
                        {isCurrent && <Star fill="#fff" color="#fff" size={28} />}
                        {locked && <Lock color={theme === "light" ? "#AFAFAF" : "#455E82"} size={22} strokeWidth={2.5} />}
                      </Pressable>
                    </Animated.View>

                    {/* XP reward badge */}
                    {!lesson.completed && !locked && (
                      <View style={styles.xpRewardBadge}>
                        <Zap color="#FFD700" size={10} />
                        <Text style={styles.xpRewardText}>{lesson.xpReward || 50} XP</Text>
                      </View>
                    )}
                    {lesson.completed && (
                      <View style={[styles.xpRewardBadge, { backgroundColor: "#1A3A1E" }]}>
                        <Check color="#58CC02" size={10} />
                        <Text style={[styles.xpRewardText, { color: "#58CC02" }]}>Done</Text>
                      </View>
                    )}

                    {/* Difficulty indicator */}
                    <View style={[styles.difficultyPill, { borderColor: locked ? "#2A3B54" : diffColor }]}>
                      <View style={[styles.difficultyDot, { backgroundColor: locked ? "#455E82" : diffColor }]} />
                      <Text style={[styles.difficultyText, { color: locked ? "#455E82" : diffColor }]}>{lesson.difficulty}</Text>
                    </View>

                    {/* Label */}
                    <View style={[styles.nodeLabelBox, {
                      backgroundColor: theme === "light" ? "#F5F5F5" : "#0C1623",
                      borderColor: theme === "light" ? "#E0E0E0" : "#22324D"
                    }]}>
                      <Text style={[styles.nodeLabelTitle, {
                        color: locked ? (theme === "light" ? "#999" : "#455E82") : (theme === "light" ? "#333" : "#F5F8FC")
                      }]}>{lesson.title}</Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Unit completion reward */}
            {unitProgress === 100 && (
              <View style={styles.unitCompleteBanner}>
                <Trophy color="#FFD700" size={20} />
                <Text style={styles.unitCompleteText}>Unit Complete! +{unitXP.total} XP earned 🎉</Text>
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 10, alignItems: "center", width: "100%" },
  unitContainer: { width: "100%", alignItems: "center", marginBottom: 50 },
  unitHeader: { width: "100%", paddingHorizontal: 20, paddingVertical: 16, marginBottom: 40, borderRadius: 16, gap: 8 },
  unitHeaderTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  unitSub: { color: "rgba(255, 255, 255, 0.8)", fontSize: 12, fontWeight: "800", letterSpacing: 1, marginBottom: 2 },
  unitTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "800" },
  unitXPBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(0,0,0,0.2)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  unitXPText: { color: "#FFD700", fontSize: 12, fontWeight: "800" },
  unitProgressTrack: { height: 8, backgroundColor: "rgba(0,0,0,0.2)", borderRadius: 4 },
  unitProgressFill: { height: 8, backgroundColor: "#FFFFFF", borderRadius: 4 },
  unitProgressLabel: { color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "600" },

  pathNodesWrapper: { alignItems: "center", gap: 22, width: "100%" },
  connectorLine: { width: 4, height: 18, borderRadius: 2, marginBottom: 4 },
  nodeContainer: { alignItems: "center", width: 160, justifyContent: "center" },
  nodeBlob: { width: 76, height: 70, borderRadius: 38, justifyContent: "center", alignItems: "center", borderBottomWidth: 8, zIndex: 10 },
  nodeCompleted: {},
  nodeCurrent: {},
  nodeLocked: {},
  currentRing: { position: "absolute", top: -2, width: 92, height: 92, borderRadius: 46, borderWidth: 4, borderColor: "rgba(28,176,246,0.3)", zIndex: 1 },
  tooltipBox: { position: "absolute", top: -45, backgroundColor: "#FFF", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 2, borderColor: "#E5E5E5", zIndex: 20 },
  tooltipText: { color: "#1CB0F6", fontWeight: "900", fontSize: 14, letterSpacing: 0.5 },
  tooltipArrow: { position: "absolute", bottom: -6, left: "50%", marginLeft: -6, width: 12, height: 12, backgroundColor: "#FFF", borderBottomWidth: 2, borderRightWidth: 2, borderColor: "#E5E5E5", transform: [{ rotate: "45deg" }] },

  xpRewardBadge: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#1A2E24", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginTop: 6 },
  xpRewardText: { color: "#FFD700", fontSize: 10, fontWeight: "800" },

  difficultyPill: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginTop: 4 },
  difficultyDot: { width: 6, height: 6, borderRadius: 3 },
  difficultyText: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },

  nodeLabelBox: { marginTop: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, borderWidth: 1, alignItems: "center", maxWidth: 150 },
  nodeLabelTitle: { fontSize: 11, fontWeight: "700", textAlign: "center" },

  unitCompleteBanner: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#1A3A1E", paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, marginTop: 10, borderWidth: 1, borderColor: "#2A5A2E" },
  unitCompleteText: { color: "#58CC02", fontWeight: "800", fontSize: 14 },
  targetGlow: {
    position: "absolute",
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#FFD700",
    zIndex: 0,
  },
});
