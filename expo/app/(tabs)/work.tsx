import * as Linking from "expo-linking";
import React, { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CalendarClock, CheckCircle2, CircleAlert, Sparkles, Send } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { CalendarPickerModal } from "@/components/date-picker";
import { extractTodoFromPrompt } from "@/lib/ai";
import { useStudy } from "@/providers/study-provider";
import { useTheme } from "@/providers/theme-provider";
import type { ReminderItem, TodoItem } from "@/types/study";

export { ErrorBoundary } from "expo-router";

function priorityColor(priority: TodoItem["priority"]) {
  if (priority === "high") {
    return "#FF8B8B";
  }
  if (priority === "medium") {
    return "#F4B466";
  }
  return "#6BE39A";
}

function buildCalendarUrl(title: string, deadlineISO?: string) {
  const start = deadlineISO ? new Date(deadlineISO) : new Date(Date.now() + 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const toGoogleDate = (date: Date) => date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${toGoogleDate(start)}/${toGoogleDate(end)}`,
    details: "Created from AI Study Planner",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function WorkScreen() {
  const {
    dailyPlan,
    todos,
    reminders,
    toggleTodo,
    updateTodo,
    addTodo,
    addReminder,
    updateReminder,
    nextActionText,
  } = useStudy();

  const { theme, colors } = useTheme();
  const styles = getStyles(colors, theme);

  const [smartInput, setSmartInput] = useState<string>("Tomorrow I have an OS quiz and need medium priority revision");
  const [manualTitle, setManualTitle] = useState<string>("");
  const [manualPriority, setManualPriority] = useState<TodoItem["priority"]>("medium");

  const smartTaskMutation = useMutation({
    mutationFn: async (message: string) => extractTodoFromPrompt(message),
    onSuccess: async (result) => {
      if (!result.shouldCreateTask) {
        Alert.alert("No study task found", "Try adding a clearer date or study goal.");
        return;
      }
      addTodo({
        title: result.title,
        category: result.category || "DSA",
        dueLabel: result.dueLabel || "Planned",
        completed: false,
        source: "ai",
        priority: result.priority,
        deadlineISO: result.deadlineISO,
      });
      if (result.deadlineISO) {
        addReminder({
          title: result.title,
          subject: result.category || "DSA",
          dueDate: result.dueLabel,
          priority: result.priority,
          dueISO: result.deadlineISO,
        });
        await Linking.openURL(buildCalendarUrl(result.title, result.deadlineISO));
      }
      Alert.alert("Task created", result.confirmation);
    },
    onError: (error) => {
      Alert.alert("Task detection failed", error.message);
    },
  });

  const upcomingDeadlines = useMemo(() => reminders.slice(0, 4), [reminders]);
  const taskList = useMemo(() => todos.slice(0, 8), [todos]);

  const [editingDeadline, setEditingDeadline] = useState<ReminderItem | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);

  const handleEditDeadline = (item: ReminderItem) => setEditingDeadline(item);
  const handleCloseEdit = () => setEditingDeadline(null);
  const handleSaveDeadline = () => {
    if (editingDeadline) {
      updateReminder(editingDeadline.id, {
        title: editingDeadline.title,
        subject: editingDeadline.subject,
        priority: editingDeadline.priority,
        dueDate: editingDeadline.dueDate,
        dueISO: editingDeadline.dueISO,
      });
      setEditingDeadline(null);
    }
  };

  const getDeadlineStatus = (iso?: string) => {
    if (!iso) return { color: "#6BE39A", text: "Upcoming" };
    const diffDays = (new Date(iso).getTime() - new Date().getTime()) / (1000 * 3600 * 24);
    if (diffDays <= 1) return { color: "#FF8B8B", text: diffDays < 0 ? "Overdue" : "Due Tomorrow" };
    if (diffDays <= 3) return { color: "#F4B466", text: `${Math.ceil(diffDays)} days left` };
    return { color: "#6BE39A", text: `${Math.ceil(diffDays)} days left` };
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} testID="work-scroll">
        <View style={styles.card}>
          <Text style={styles.title}>Work</Text>
          <Text style={styles.subtitle}>Today’s plan, smart task capture, priority queue, and editable deadlines.</Text>
          <View style={styles.callout}>
            <Sparkles color="#6BE39A" size={16} />
            <Text style={styles.calloutText}>{nextActionText}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Today’s Plan</Text>
          <View style={styles.stack}>
            {dailyPlan.map((item) => (
              <View key={item.id} style={styles.planRow}>
                <View style={[styles.priorityDot, { backgroundColor: priorityColor(item.priority) }]} />
                <View style={styles.planCopy}>
                  <Text style={styles.planTitle}>{item.title}</Text>
                  <Text style={styles.planMeta}>{item.block} · {item.subject}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>AI Study Assistant</Text>
          <Text style={styles.subtitle}>Chat with your AI to quickly add tasks. Example: "Tomorrow I have a DBMS test"</Text>
          <View style={styles.chatInputRow}>
            <TextInput
              value={smartInput}
              onChangeText={setSmartInput}
              placeholder="Tell me what's upcoming..."
              placeholderTextColor="#6E85A4"
              style={styles.chatInput}
              testID="work-smart-input"
            />
            <Pressable onPress={() => {
              if (smartInput.trim()) {
                smartTaskMutation.mutate(smartInput);
                setSmartInput("");
              }
            }} style={styles.chatSendBtn} testID="work-smart-submit-button">
              {smartTaskMutation.isPending ? <ActivityIndicator color="#08101D" /> : <Send color="#08101D" size={18} />}
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Quick Add</Text>
          <TextInput value={manualTitle} onChangeText={setManualTitle} placeholder="Add manual task" placeholderTextColor="#6E85A4" style={styles.input} testID="work-manual-title" />
          <View style={styles.priorityRow}>
            {(["low", "medium", "high"] as TodoItem["priority"][]).map((priority) => (
              <Pressable key={priority} onPress={() => setManualPriority(priority)} style={[styles.priorityChip, manualPriority === priority ? styles.priorityChipActive : null]} testID={`work-priority-${priority}`}>
                <Text style={styles.priorityChipText}>{priority.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            onPress={() => {
              if (!manualTitle.trim()) {
                return;
              }
              addTodo({
                title: manualTitle.trim(),
                category: "General",
                dueLabel: "Planned",
                completed: false,
                source: "manual",
                priority: manualPriority,
              });
              setManualTitle("");
            }}
            style={styles.primaryButton}
            testID="work-manual-add-button"
          >
            <Text style={styles.primaryButtonText}>Add task</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Tasks with priorities</Text>
          <View style={styles.stack}>
            {taskList.map((todo) => (
              <View key={todo.id} style={styles.todoRow}>
                <Pressable onPress={() => toggleTodo(todo.id)} style={styles.checkButton} testID={`work-toggle-${todo.id}`}>
                  <CheckCircle2 color={todo.completed ? "#6BE39A" : "#5D7390"} size={18} />
                </Pressable>
                <View style={styles.planCopy}>
                  <Text style={[styles.planTitle, todo.completed ? styles.completedText : null]}>{todo.title}</Text>
                  <Text style={styles.planMeta}>{todo.category} · {todo.dueLabel}</Text>
                </View>
                <View style={[styles.priorityPill, { backgroundColor: priorityColor(todo.priority) }]}>
                  <Text style={styles.priorityPillText}>{todo.priority}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Upcoming deadlines</Text>
          <View style={styles.stack}>
            {upcomingDeadlines.map((reminder) => {
              const status = getDeadlineStatus(reminder.dueISO);
              return (
                <Pressable key={reminder.id} onPress={() => handleEditDeadline(reminder)} style={styles.deadlineRow} testID={`deadline-edit-${reminder.id}`}>
                  <View style={[styles.deadlineStatusLine, { backgroundColor: status.color }]} />
                  <View style={styles.planCopy}>
                    <Text style={styles.planTitle}>{reminder.title}</Text>
                    <Text style={styles.planMeta}>{reminder.subject} · {reminder.dueDate}</Text>
                  </View>
                  <View style={styles.deadlineRight}>
                    <Text style={[styles.countdownText, { color: status.color }]}>{status.text}</Text>
                    <View style={[styles.priorityPill, { backgroundColor: priorityColor(reminder.priority) }]}>
                      <Text style={styles.priorityPillText}>{reminder.priority}</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
            {upcomingDeadlines.length === 0 && (
              <View style={styles.calloutMuted}>
                <CircleAlert color="#7C92AE" size={16} />
                <Text style={styles.calloutMutedText}>No upcoming deadlines right now.</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      {editingDeadline && (
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Deadline</Text>
            <TextInput
              value={editingDeadline.title}
              onChangeText={(t) => setEditingDeadline({ ...editingDeadline, title: t })}
              style={styles.input}
              placeholder="Deadline Title"
              placeholderTextColor="#6E85A4"
            />
            <TextInput
              value={editingDeadline.subject}
              onChangeText={(s) => setEditingDeadline({ ...editingDeadline, subject: s })}
              style={styles.input}
              placeholder="Subject"
              placeholderTextColor="#6E85A4"
            />
            <Pressable style={styles.input} onPress={() => setShowCalendar(true)}>
              <Text style={{ color: "#F5F8FC" }}>{editingDeadline.dueDate}</Text>
            </Pressable>
            <View style={styles.priorityRow}>
              {(["low", "medium", "high"] as TodoItem["priority"][]).map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setEditingDeadline({ ...editingDeadline, priority: p })}
                  style={[styles.priorityChip, editingDeadline.priority === p ? styles.priorityChipActive : null]}
                >
                  <Text style={styles.priorityChipText}>{p.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.actionRow}>
              <Pressable onPress={handleCloseEdit} style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleSaveDeadline} style={styles.primaryButton}>
                <Text style={styles.primaryButtonText}>Save Details</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {showCalendar && (
        <CalendarPickerModal
          visible={showCalendar}
          onClose={() => setShowCalendar(false)}
          onSelect={(iso: string) => {
            const dateStr = new Date(iso).toLocaleDateString();
            setEditingDeadline((prev: ReminderItem | null) => prev ? { ...prev, dueISO: iso, dueDate: dateStr } : null);
          }}
          initialDateISO={editingDeadline?.dueISO}
        />
      )}
    </SafeAreaView>
  );
}
const getStyles = (colors: any, theme: string) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, gap: 14, backgroundColor: colors.background },
  card: { borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, padding: 16, gap: 12 },
  title: { color: colors.text, fontSize: 28, fontWeight: "800" as const },
  subtitle: { color: colors.textMuted, lineHeight: 21 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "700" as const },
  callout: { flexDirection: "row", gap: 10, alignItems: "center", borderRadius: 16, backgroundColor: theme === "light" ? "#E8F5E9" : "#10261D", borderWidth: 1, borderColor: theme === "light" ? "#C8E6C9" : "#214334", padding: 12 },
  calloutText: { flex: 1, color: theme === "light" ? "#2E7D32" : "#D7F3E4", lineHeight: 20, fontWeight: "700" as const },
  calloutMuted: { flexDirection: "row", gap: 10, alignItems: "center", borderRadius: 16, backgroundColor: colors.cardAlt, padding: 12 },
  calloutMutedText: { color: colors.textMuted },
  stack: { gap: 10 },
  planRow: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, backgroundColor: colors.cardAlt, padding: 12 },
  priorityDot: { width: 10, height: 10, borderRadius: 999 },
  planCopy: { flex: 1, gap: 4 },
  planTitle: { color: colors.text, fontWeight: "700" as const },
  planMeta: { color: colors.textMuted, fontSize: 12 },
  chatInputRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  chatInput: { flex: 1, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, color: colors.text, paddingHorizontal: 16, paddingVertical: 14 },
  chatSendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  textArea: { minHeight: 100, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, color: colors.text, padding: 14, textAlignVertical: "top" as const },
  input: { borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, color: colors.text, paddingHorizontal: 14, paddingVertical: 14 },
  primaryButton: { borderRadius: 14, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 14, alignItems: "center" },
  primaryButtonText: { color: "#FFF", fontWeight: "800" as const },
  secondaryButton: { flexDirection: "row", gap: 8, alignItems: "center", borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 10 },
  secondaryButtonText: { color: colors.text, fontWeight: "700" as const, fontSize: 12 },
  priorityRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" as const },
  priorityChip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 10 },
  priorityChipActive: { backgroundColor: colors.card, borderColor: colors.primary },
  priorityChipText: { color: colors.text, fontWeight: "700" as const, fontSize: 12 },
  todoRow: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 16, backgroundColor: colors.cardAlt, padding: 12 },
  checkButton: { width: 28, alignItems: "center" },
  completedText: { textDecorationLine: "line-through" as const, color: colors.textMuted },
  priorityPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  priorityPillText: { color: "#08101D", fontWeight: "800" as const, fontSize: 11, textTransform: "uppercase" as const },
  deadlineRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, backgroundColor: colors.cardAlt, padding: 12, paddingLeft: 0, overflow: "hidden" },
  deadlineStatusLine: { width: 4, height: "100%", borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  deadlineRight: { alignItems: "flex-end", gap: 6 },
  countdownText: { fontSize: 12, fontWeight: "700" as const },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 20 },
  modalCard: { backgroundColor: colors.card, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: colors.border, gap: 16 },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: "700" as const },
  actionRow: { flexDirection: "row", gap: 12, justifyContent: "flex-end", marginTop: 8 },
});