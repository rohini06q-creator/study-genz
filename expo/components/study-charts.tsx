import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Polyline, Rect } from "react-native-svg";

import type { ProgressPoint, SubjectPerformance, TimeDistributionItem } from "@/types/study";

function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

function describeArc(x: number, y: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(x, y, radius, endAngle);
  const end = polarToCartesian(x, y, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

export function AnimatedProgressRing({
  covered,
  remaining,
  label,
  totalItems,
  completedItems,
  estimatedDays,
  dailyPace,
  status,
}: {
  covered: number;
  remaining: number;
  label: string;
  totalItems?: number;
  completedItems?: number;
  estimatedDays?: number;
  dailyPace?: number;
  status?: string;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  const ringColor = status === "on-track" ? "#52D68B" : status === "delayed" ? "#F4B466" : status === "behind" ? "#FF8B8B" : "#52D68B";

  useEffect(() => {
    Animated.timing(progress, {
      toValue: covered,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [covered, progress]);

  const circumference = 2 * Math.PI * 52;
  const animatedStroke = progress.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  return (
    <View style={styles.ringCard} testID="syllabus-progress-ring">
      <View style={styles.ringHero}>
        <View style={styles.ringShell}>
          <Svg width={160} height={160}>
            <Circle cx={80} cy={80} r={52} stroke="#1A2B40" strokeWidth={14} fill="none" />
            <AnimatedCircle cx={80} cy={80} r={52} stroke={ringColor} strokeWidth={14} fill="none" strokeDasharray={`${circumference} ${circumference}`} strokeDashoffset={animatedStroke} strokeLinecap="round" transform="rotate(-90 80 80)" />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={styles.ringValue}>{covered}%</Text>
            {completedItems !== undefined && totalItems !== undefined && (
              <Text style={styles.ringFraction}>{completedItems}/{totalItems} done</Text>
            )}
            <Text style={styles.ringLabel}>{label}</Text>
          </View>
        </View>
        
        {estimatedDays !== undefined && dailyPace !== undefined && status !== undefined && (
          <View style={styles.ringStatsBlock}>
            <View style={styles.ringStat}>
              <Text style={styles.ringStatLabel}>Est. Completion</Text>
              <Text style={styles.ringStatValue}>{estimatedDays} days</Text>
            </View>
            <View style={styles.ringStat}>
              <Text style={styles.ringStatLabel}>Required Pace</Text>
              <Text style={styles.ringStatValue}>{dailyPace} tasks/day</Text>
            </View>
            <View style={styles.ringStat}>
              <Text style={styles.ringStatLabel}>Status</Text>
              <Text style={[styles.ringStatValue, { color: ringColor }]}>
                {status === "on-track" ? "On Track" : status === "delayed" ? "Moderate Delay" : "Behind Schedule"}
              </Text>
            </View>
          </View>
        )}
      </View>
      <View style={styles.ringLegendRow}>
        <View style={styles.legendPill}><View style={[styles.legendDot, { backgroundColor: ringColor }]} /><Text style={styles.legendPillText}>Covered {covered}%</Text></View>
        <View style={styles.legendPill}><View style={[styles.legendDot, { backgroundColor: "#1A2B40" }]} /><Text style={styles.legendPillText}>Remaining {remaining}%</Text></View>
      </View>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function LineChartCard({ data }: { data: ProgressPoint[] }) {
  const points = useMemo<string>(() => {
    if (data.length === 0) {
      return "";
    }
    const maxValue = Math.max(...data.map((item) => item.value), 1);
    return data.map((item, index) => {
      const x = (index / Math.max(data.length - 1, 1)) * 280 + 10;
      const y = 110 - (item.value / maxValue) * 84;
      return `${x},${y}`;
    }).join(" ");
  }, [data]);

  return (
    <View style={styles.chartShell} testID="line-chart-card">
      <Text style={styles.chartTitle}>Trend line</Text>
      <Text style={styles.chartSubtitle}>Progress over time</Text>
      <Svg width={300} height={120}>
        <Rect x={10} y={12} width={280} height={96} rx={16} fill="#0F1A2A" />
        <Polyline points={points} fill="none" stroke="#8CC6FF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      <View style={styles.labelRow}>
        {data.map((item) => <Text key={item.label} style={styles.axisLabel}>{item.label}</Text>)}
      </View>
    </View>
  );
}

export function BarChartCard({ data }: { data: SubjectPerformance[] }) {
  const maxValue = Math.max(...data.map((item) => item.value), 1);

  return (
    <View style={styles.chartShell} testID="bar-chart-card">
      <Text style={styles.chartTitle}>Performance bars</Text>
      <Text style={styles.chartSubtitle}>Subject-wise readiness</Text>
      <View style={styles.barList}>
        {data.map((item) => (
          <View key={item.subject} style={styles.barRow}>
            <View style={styles.barHeaderRow}>
              <Text style={styles.barLabel}>{item.subject}</Text>
              <Text style={styles.barValue}>{item.value}%</Text>
            </View>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${(item.value / maxValue) * 100}%` }]} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function PieChartCard({ data }: { data: TimeDistributionItem[] }) {
  const total = Math.max(data.reduce((sum, item) => sum + item.value, 0), 1);
  let currentAngle = 0;

  return (
    <View style={styles.chartShell} testID="pie-chart-card">
      <Text style={styles.chartTitle}>Time split</Text>
      <Text style={styles.chartSubtitle}>Study time distribution</Text>
      <View style={styles.pieWrap}>
        <Svg width={144} height={144}>
          <Circle cx={72} cy={72} r={48} fill="#0F1A2A" />
          {data.map((item) => {
            const sliceAngle = (item.value / total) * 360;
            const path = describeArc(72, 72, 48, currentAngle, currentAngle + sliceAngle);
            currentAngle += sliceAngle;
            return <Path key={item.label} d={path} stroke={item.color} strokeWidth={24} fill="none" strokeLinecap="butt" />;
          })}
        </Svg>
        <View style={styles.legendList}>
          {data.map((item) => (
            <View key={item.label} style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: item.color }]} />
              <Text style={styles.legendText}>{item.label}</Text>
              <Text style={styles.legendValue}>{item.value}h</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ringCard: { borderRadius: 26, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0D1828", padding: 18, gap: 16 },
  ringHero: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" as const, gap: 20 },
  ringShell: { alignItems: "center", justifyContent: "center" },
  ringCenter: { position: "absolute", alignItems: "center", gap: 4 },
  ringValue: { color: "#F5F8FC", fontSize: 28, fontWeight: "800" as const },
  ringFraction: { color: "#8CC6FF", fontSize: 12, fontWeight: "700" as const },
  ringLabel: { color: "#8AA2BF", fontSize: 12, fontWeight: "700" as const },
  ringStatsBlock: { flex: 1, gap: 12, minWidth: 120 },
  ringStat: { gap: 4 },
  ringStatLabel: { color: "#8AA2BF", fontSize: 12, fontWeight: "700" as const, textTransform: "uppercase" as const },
  ringStatValue: { color: "#F5F8FC", fontSize: 16, fontWeight: "800" as const },
  ringLegendRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" as const, justifyContent: "center" },
  legendPill: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, backgroundColor: "#101A2A", paddingHorizontal: 12, paddingVertical: 10 },
  legendPillText: { color: "#DDE8F8", fontSize: 12, fontWeight: "700" as const },
  chartShell: { borderRadius: 22, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0D1828", padding: 16, gap: 12 },
  chartTitle: { color: "#F5F8FC", fontWeight: "700" as const, fontSize: 16 },
  chartSubtitle: { color: "#7E94B2", fontSize: 12 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 10 },
  axisLabel: { color: "#6F86A6", fontSize: 11 },
  barList: { gap: 12 },
  barRow: { gap: 8 },
  barHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  barLabel: { color: "#D7E3F4", fontWeight: "600" as const },
  barTrack: { height: 12, borderRadius: 999, backgroundColor: "#132034", overflow: "hidden" },
  barFill: { height: 12, borderRadius: 999, backgroundColor: "#7CC6FF" },
  barValue: { color: "#9FD0FF", fontSize: 12, fontWeight: "700" as const },
  pieWrap: { flexDirection: "row", gap: 14, alignItems: "center", flexWrap: "wrap" as const },
  legendList: { flex: 1, gap: 10, minWidth: 140 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 999 },
  legendText: { flex: 1, color: "#D7E3F4", fontSize: 12 },
  legendValue: { color: "#9FD0FF", fontWeight: "700" as const, fontSize: 12 },
});
