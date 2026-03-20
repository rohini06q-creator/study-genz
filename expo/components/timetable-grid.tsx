import React, { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Alert } from "react-native";

import type { TimetableClass } from "@/types/study";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const HOURS = Array.from({ length: 15 }, (_, i) => i + 8); // 8 AM to 10 PM

function parseTimeSpan(timeStr: string) {
  // Try to parse "10:00 AM - 11:30 AM" or similar
  const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)\s*-\s*(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return null;
  
  let [, h1, m1, p1, h2, m2, p2] = match;
  let startH = parseInt(h1, 10);
  if (p1.toUpperCase() === "PM" && startH !== 12) startH += 12;
  if (p1.toUpperCase() === "AM" && startH === 12) startH = 0;
  
  let endH = parseInt(h2, 10);
  if (p2.toUpperCase() === "PM" && endH !== 12) endH += 12;
  if (p2.toUpperCase() === "AM" && endH === 12) endH = 0;

  const start = startH + parseInt(m1, 10) / 60;
  const end = endH + parseInt(m2, 10) / 60;
  
  return { start, end };
}

export function TimetableGrid({
  classes,
  onClassPress,
}: {
  classes: TimetableClass[];
  onClassPress: (cls: TimetableClass) => void;
}) {
  const parsedClasses = useMemo(() => {
    return classes.map(cls => {
      const times = parseTimeSpan(cls.time);
      if (!times) {
        // approximate if unparseable
        return { ...cls, top: -1, height: -1 };
      }
      return {
        ...cls,
        top: (times.start - 8) * 60,
        height: (times.end - times.start) * 60,
      };
    });
  }, [classes]);

  return (
    <ScrollView horizontal style={styles.container} contentContainerStyle={styles.scrollContent}>
      <View style={styles.grid}>
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View style={styles.timeAxisHeader} />
          {DAYS.map(day => (
            <View key={day} style={styles.dayHeader}>
              <Text style={styles.dayHeaderText}>{day}</Text>
            </View>
          ))}
        </View>

        <View style={styles.body}>
          {/* Time Axis */}
          <View style={styles.timeAxis}>
            {HOURS.map(h => (
              <View key={h} style={styles.timeLabelBox}>
                <Text style={styles.timeLabel}>{h === 12 ? '12 PM' : h > 12 ? `${h - 12} PM` : `${h} AM`}</Text>
              </View>
            ))}
          </View>

          {/* Columns */}
          {DAYS.map((day, ix) => {
            const dayClasses = parsedClasses.filter(c => c.day === day && c.top >= 0);
            return (
              <View key={`col-${day}`} style={styles.dayColumn}>
                {/* Horizontal grid lines */}
                {HOURS.map(h => (
                  <View key={`line-${h}`} style={styles.gridLine} />
                ))}

                {/* Classes */ }
                {dayClasses.map(cls => (
                  <Pressable
                    key={cls.id}
                    onPress={() => onClassPress(cls)}
                    style={[
                      styles.classCard,
                      { top: cls.top, height: Math.max(cls.height, 40), backgroundColor: cls.accent + '20', borderLeftColor: cls.accent }
                    ]}
                  >
                    <Text style={[styles.classTitle, { color: cls.accent }]} numberOfLines={1}>{cls.title}</Text>
                    <Text style={styles.classMeta} numberOfLines={1}>{cls.room}</Text>
                  </Pressable>
                ))}
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: "#0C1623", borderRadius: 16, borderWidth: 1, borderColor: "#22324D" },
  scrollContent: { paddingBottom: 20 },
  grid: { minWidth: 800 },
  headerRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#22324D", backgroundColor: "#101A2A" },
  timeAxisHeader: { width: 60, borderRightWidth: 1, borderRightColor: "#22324D" },
  dayHeader: { flex: 1, minWidth: 100, paddingVertical: 12, alignItems: "center", borderRightWidth: 1, borderRightColor: "#22324D" },
  dayHeaderText: { color: "#D7E3F4", fontWeight: "700", fontSize: 13 },
  body: { flexDirection: "row", height: 15 * 60 },
  timeAxis: { width: 60, borderRightWidth: 1, borderRightColor: "#22324D", backgroundColor: "#101A2A" },
  timeLabelBox: { height: 60, alignItems: "center", paddingTop: 8 },
  timeLabel: { color: "#6E85A4", fontSize: 11, fontWeight: "600" },
  dayColumn: { flex: 1, minWidth: 100, borderRightWidth: 1, borderRightColor: "#22324D" },
  gridLine: { height: 60, borderBottomWidth: 1, borderBottomColor: "#1A2B40", width: "100%" },
  classCard: { position: "absolute", left: 4, right: 4, borderRadius: 6, borderLeftWidth: 3, padding: 6, overflow: "hidden" },
  classTitle: { fontSize: 11, fontWeight: "700" },
  classMeta: { fontSize: 10, color: "#8AA2BF", marginTop: 2 },
});
