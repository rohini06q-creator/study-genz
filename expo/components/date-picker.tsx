import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";

export function CalendarPickerModal({
  visible,
  onClose,
  onSelect,
  initialDateISO,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (iso: string) => void;
  initialDateISO?: string;
}) {
  const initial = initialDateISO ? new Date(initialDateISO) : new Date();
  const [currentMonth, setCurrentMonth] = useState(initial);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const handlePrevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
  const handleNextMonth = () => setCurrentMonth(new Date(year, month + 1, 1));

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = Array.from({ length: daysInMonth }, (_, index) => index + 1);
  const padding = Array.from({ length: firstDayIndex === 0 ? 6 : firstDayIndex - 1 }, (_, index) => index);

  const isPast = (day: number) => {
    const d = new Date(year, month, day);
    d.setHours(0, 0, 0, 0);
    return d.getTime() < today.getTime();
  };

  const handleSelect = (day: number) => {
    const selected = new Date(year, month, day);
    selected.setHours(initial.getHours());
    selected.setMinutes(initial.getMinutes());
    onSelect(selected.toISOString());
    onClose();
  };

  const setQuickDate = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    d.setHours(initial.getHours());
    d.setMinutes(initial.getMinutes());
    onSelect(d.toISOString());
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.header}>
            <Text style={styles.title}>Select Date</Text>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X color="#AFC2DB" size={20} />
            </Pressable>
          </View>

          <View style={styles.monthSelector}>
            <Pressable onPress={handlePrevMonth} style={styles.navBtn}>
              <ChevronLeft color="#D7E3F4" size={20} />
            </Pressable>
            <Text style={styles.monthText}>
              {currentMonth.toLocaleString("default", { month: "long" })} {year}
            </Text>
            <Pressable onPress={handleNextMonth} style={styles.navBtn}>
              <ChevronRight color="#D7E3F4" size={20} />
            </Pressable>
          </View>

          <View style={styles.grid}>
            {["M", "T", "W", "T", "F", "S", "S"].map((day, ix) => (
              <Text key={`h-${ix}`} style={styles.dayHeader}>{day}</Text>
            ))}
            {padding.map((_, ix) => (
              <View key={`pad-${ix}`} style={styles.dayCell} />
            ))}
            {days.map((day) => {
              const disabled = isPast(day);
              return (
                <Pressable
                  key={`day-${day}`}
                  style={[styles.dayCell, disabled ? styles.dayDisabled : null]}
                  onPress={() => !disabled && handleSelect(day)}
                  disabled={disabled}
                >
                  <Text style={[styles.dayText, disabled ? styles.dayTextDisabled : null]}>{day}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.quickRow}>
            <Pressable onPress={() => setQuickDate(0)} style={styles.quickBtn}>
              <Text style={styles.quickBtnText}>Today</Text>
            </Pressable>
            <Pressable onPress={() => setQuickDate(1)} style={styles.quickBtn}>
              <Text style={styles.quickBtnText}>Tomorrow</Text>
            </Pressable>
            <Pressable onPress={() => setQuickDate(7)} style={styles.quickBtn}>
              <Text style={styles.quickBtnText}>Next Week</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 20 },
  modal: { backgroundColor: "#0C1623", borderRadius: 24, padding: 20, borderWidth: 1, borderColor: "#22324D", gap: 20 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "#F5F8FC", fontSize: 18, fontWeight: "700" },
  closeBtn: { padding: 4 },
  monthSelector: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  navBtn: { padding: 8, borderRadius: 12, backgroundColor: "#101A2A" },
  monthText: { color: "#D7E3F4", fontSize: 16, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  dayHeader: { width: `${100 / 7 - 2}%`, textAlign: "center", color: "#6E85A4", fontSize: 12, fontWeight: "600", marginBottom: 8 },
  dayCell: { width: `${100 / 7 - 2}%`, aspectRatio: 1, justifyContent: "center", alignItems: "center", borderRadius: 12, backgroundColor: "#101A2A" },
  dayDisabled: { backgroundColor: "transparent" },
  dayText: { color: "#F5F8FC", fontSize: 14, fontWeight: "600" },
  dayTextDisabled: { color: "#31435A" },
  quickRow: { flexDirection: "row", gap: 10, justifyContent: "center" },
  quickBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: "#17304C" },
  quickBtnText: { color: "#9FD0FF", fontSize: 13, fontWeight: "700" },
});
