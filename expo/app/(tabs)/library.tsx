import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import * as DocumentPicker from "expo-document-picker";
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Code2, FolderPlus, Link2, NotebookPen, Pencil, Plus, Radio, Trash2, Video, Search, Upload } from "lucide-react-native";
import { useStudy } from "@/providers/study-provider";
import { useTheme } from "@/providers/theme-provider";
import type { NoteItem, ResourceItem, ResourceType } from "@/types/study";
import { LearningPath } from "@/components/learning-path";
import { useRouter } from "expo-router";
import { Zap, Trophy } from "lucide-react-native";

export { ErrorBoundary } from "expo-router";

const ACCENTS = ["#73C2FB", "#FF8F70", "#F7D06B", "#67D5B5", "#D6A7FF"];

function getTypeIcon(type: ResourceType) {
  if (type === "video") {
    return <Video color="#9FD0FF" size={16} />;
  }
  if (type === "audio") {
    return <Radio color="#9FD0FF" size={16} />;
  }
  if (type === "link") {
    return <Link2 color="#9FD0FF" size={16} />;
  }
  if (type === "code") {
    return <Code2 color="#6BE39A" size={16} />;
  }
  return <NotebookPen color="#9FD0FF" size={16} />;
}

export default function LibraryScreen() {
  const {
    activeNote,
    notes,
    setActiveNote,
    addNoteTab,
    renameNoteTab,
    deleteNoteTab,
    updateNoteContent,
    clearNoteContent,
    folders,
    addFolder,
    resources,
    addResource,
  } = useStudy();
  
  const { learningPath, xp, level, streak, completeLesson } = useStudy();
  const router = useRouter();

  const { theme, colors } = useTheme();
  const styles = getStyles(colors, theme);

  const [folderName, setFolderName] = useState<string>("");
  const [resourceTitle, setResourceTitle] = useState<string>("");
  const [resourceUrl, setResourceUrl] = useState<string>("");
  const [resourceType, setResourceType] = useState<ResourceType>("link");
  const [selectedFolderId, setSelectedFolderId] = useState<string>(folders[0]?.id ?? "");
  const [draftContent, setDraftContent] = useState<string>(activeNote?.content ?? "");
  const [savedFlash, setSavedFlash] = useState<string>(activeNote?.updatedAt ?? "Saved");
  const [renamingId, setRenamingId] = useState<string>("");
  const [renameDraft, setRenameDraft] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterType, setFilterType] = useState<ResourceType | "all">("all");

  const groupedResources = useMemo<Record<string, ResourceItem[]>>(() => {
    return folders.reduce<Record<string, ResourceItem[]>>((accumulator, folder) => {
      let fRes = resources.filter((resource) => resource.folderId === folder.id);
      if (filterType !== "all") {
        fRes = fRes.filter((r) => r.type === filterType);
      }
      if (searchQuery.trim()) {
        fRes = fRes.filter((r) => 
          r.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
          r.meta.toLowerCase().includes(searchQuery.toLowerCase())
        );
      }
      accumulator[folder.id] = fRes;
      return accumulator;
    }, {});
  }, [folders, resources, filterType, searchQuery]);

  useEffect(() => {
    setDraftContent(activeNote?.content ?? "");
    setSavedFlash(activeNote?.updatedAt ?? "Saved");
  }, [activeNote]);

  useEffect(() => {
    if (!selectedFolderId && folders[0]?.id) {
      setSelectedFolderId(folders[0].id);
    }
  }, [folders, selectedFolderId]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!activeNote || draftContent === activeNote.content) {
        return;
      }
      updateNoteContent(activeNote.id, draftContent);
      setSavedFlash("Saved");
    }, 500);

    return () => clearTimeout(timeout);
  }, [activeNote, draftContent, updateNoteContent]);

  const handleAddFolder = () => {
    if (!folderName.trim()) {
      return;
    }
    addFolder({
      name: folderName.trim(),
      accent: ACCENTS[folders.length % ACCENTS.length],
      description: "Custom learning path",
    });
    setFolderName("");
  };

  const handleAddResource = () => {
    if (!resourceTitle.trim() || !resourceUrl.trim() || !selectedFolderId) {
      Alert.alert("Missing info", "Choose a subject path and add both title and URL.");
      return;
    }
    const selectedFolder = folders.find((folder) => folder.id === selectedFolderId);
    addResource({
      folderId: selectedFolderId,
      title: resourceTitle.trim(),
      type: resourceType,
      url: resourceUrl.trim(),
      meta: `${resourceType.toUpperCase()} · Added now`,
      subject: selectedFolder?.name ?? "General",
    });
    setResourceTitle("");
    setResourceUrl("");
  };

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        setResourceUrl(file.uri);
        if (!resourceTitle) {
          setResourceTitle(file.name || "Uploaded Document");
        }
        if (file.mimeType?.includes("video")) setResourceType("video");
        else if (file.mimeType?.includes("audio")) setResourceType("audio");
        else if (file.mimeType?.includes("pdf")) setResourceType("pdf");
        else if (file.mimeType?.includes("image") || file.mimeType?.includes("text")) setResourceType("pdf");
      }
    } catch {}
  };

  const handleRename = (note: NoteItem) => {
    const nextTitle = renameDraft.trim();
    if (!nextTitle) {
      setRenamingId("");
      return;
    }
    renameNoteTab(note.id, nextTitle);
    setRenamingId("");
  };

  const selectedResources = groupedResources[selectedFolderId] ?? [];

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} testID="library-scroll">
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>Notes</Text>
              <Text style={styles.subtitle}>Richer writing surface with stronger tabs, add note, autosave, clear, and copy actions.</Text>
            </View>
            <View style={styles.savedPill}>
              <Text style={styles.savedPillText}>{savedFlash}</Text>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
            {notes.map((note) => {
              const isActive = activeNote?.id === note.id;
              const isRenaming = renamingId === note.id;
              return (
                <View key={note.id} style={[styles.noteTab, isActive ? styles.noteTabActive : null]}>
                  <Pressable onPress={() => setActiveNote(note.id)} style={styles.noteTabLabelWrap} testID={`note-tab-${note.id}`}>
                    {isRenaming ? (
                      <TextInput
                        value={renameDraft}
                        onChangeText={setRenameDraft}
                        onSubmitEditing={() => handleRename(note)}
                        style={styles.noteTabInput}
                        autoFocus
                        testID={`note-rename-${note.id}`}
                      />
                    ) : (
                      <Text style={styles.noteTabText}>{note.title}</Text>
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setRenamingId(note.id);
                      setRenameDraft(note.title);
                    }}
                    style={styles.noteIconButton}
                    testID={`rename-note-${note.id}`}
                  >
                    <Pencil color="#AFC2DB" size={14} />
                  </Pressable>
                  {notes.length > 1 ? (
                    <Pressable onPress={() => deleteNoteTab(note.id)} style={styles.noteIconButton} testID={`delete-note-${note.id}`}>
                      <Trash2 color="#E49A9A" size={14} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
            <Pressable onPress={() => addNoteTab(`Note ${notes.length + 1}`)} style={styles.addTabButton} testID="add-note-tab-button">
              <Plus color="#D9E7F9" size={14} />
              <Text style={styles.addTabText}>Add tab</Text>
            </Pressable>
          </ScrollView>

          <View style={styles.editorShell}>
            <Text style={styles.editorOverline}>Writing surface</Text>
            <TextInput
              multiline
              value={draftContent}
              onChangeText={(value) => {
                setDraftContent(value);
                setSavedFlash("Saving...");
              }}
              placeholder="Jot down reminders, study ideas, or quick takeaways..."
              placeholderTextColor="#6E85A4"
              style={styles.noteInput}
              testID="notes-main-input"
            />
          </View>

          <View style={styles.noteActions}>
            <Pressable
              onPress={() => {
                if (!activeNote) {
                  return;
                }
                clearNoteContent(activeNote.id);
                setDraftContent("");
                setSavedFlash("Saved");
              }}
              style={styles.secondaryButton}
              testID="clear-note-button"
            >
              <Text style={styles.secondaryButtonText}>Clear</Text>
            </Pressable>
            <Pressable
              onPress={async () => {
                await Clipboard.setStringAsync(draftContent);
                setSavedFlash("Copied");
              }}
              style={styles.secondaryButton}
              testID="copy-note-button"
            >
              <Text style={styles.secondaryButtonText}>Copy</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.sectionTitle}>Learning paths</Text>
            <FolderPlus color="#9FD0FF" size={18} />
          </View>
          <Text style={styles.subtitle}>Subject materials now feel like connected journeys for CS / IT prep, including code practice alongside PDFs, videos, and links.</Text>
          <View style={styles.row}>
            <TextInput value={folderName} onChangeText={setFolderName} placeholder="New subject path" placeholderTextColor="#6E85A4" style={styles.input} testID="library-folder-input" />
            <Pressable onPress={handleAddFolder} style={styles.primaryButton} testID="library-folder-button">
              <Text style={styles.primaryButtonText}>Add path</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Add material</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.folderPillsRow}>
            {folders.map((folder) => {
              const isSelected = folder.id === selectedFolderId;
              return (
                <Pressable
                  key={folder.id}
                  onPress={() => setSelectedFolderId(folder.id)}
                  style={[styles.folderPill, isSelected ? { borderColor: folder.accent, backgroundColor: "#142338" } : null]}
                  testID={`library-folder-pill-${folder.id}`}
                >
                  <View style={[styles.folderAccent, { backgroundColor: folder.accent }]} />
                  <Text style={styles.folderPillText}>{folder.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <TextInput value={resourceTitle} onChangeText={setResourceTitle} placeholder="Resource title" placeholderTextColor="#6E85A4" style={styles.input} testID="library-resource-title" />
          <View style={styles.urlRow}>
            <TextInput value={resourceUrl} onChangeText={setResourceUrl} placeholder="URL or cloud file link" placeholderTextColor="#6E85A4" style={[styles.input, { flex: 1 }]} testID="library-resource-url" />
            <Pressable onPress={handlePickFile} style={styles.uploadBtn}>
              <Upload color="#9FD0FF" size={18} />
            </Pressable>
          </View>
          <View style={styles.typeRow}>
            {(["pdf", "video", "audio", "link", "code"] as ResourceType[]).map((type) => (
              <Pressable key={type} onPress={() => setResourceType(type)} style={[styles.typeChip, resourceType === type ? styles.typeChipActive : null]} testID={`resource-type-${type}`}>
                <Text style={styles.typeChipText}>{type.toUpperCase()}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={handleAddResource} style={styles.primaryButton} testID="library-resource-button">
            <Text style={styles.primaryButtonText}>Save material</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Filter & Search</Text>
          <View style={styles.searchRow}>
            <Search color="#6E85A4" size={18} />
            <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search materials..." placeholderTextColor="#6E85A4" style={styles.searchInput} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeRow}>
            <Pressable onPress={() => setFilterType("all")} style={[styles.typeChip, filterType === "all" ? styles.typeChipActive : null]}>
              <Text style={styles.typeChipText}>ALL</Text>
            </Pressable>
            {(["pdf", "video", "audio", "link", "code"] as ResourceType[]).map((type) => (
              <Pressable key={type} onPress={() => setFilterType(type)} style={[styles.typeChip, filterType === type ? styles.typeChipActive : null]}>
                <Text style={styles.typeChipText}>{type.toUpperCase()}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Connected subject journey</Text>
          {folders.map((folder) => {
            const folderResources = groupedResources[folder.id] ?? [];
            return (
              <View key={folder.id} style={styles.pathCard}>
                <View style={styles.pathHeader}>
                  <View style={[styles.pathCircle, { backgroundColor: folder.accent }]} />
                  <View style={styles.pathHeaderCopy}>
                    <Text style={styles.folderTitle}>{folder.name}</Text>
                    <Text style={styles.pathSubtitle}>{folder.description ?? "Learning path"}</Text>
                  </View>
                </View>
                <View style={styles.pathRail}>
                  {folderResources.map((resource, index) => (
                    <Pressable key={resource.id} onPress={() => void Linking.openURL(resource.url)} style={styles.pathStep} testID={`library-resource-${resource.id}`}>
                      <View style={styles.pathNodeColumn}>
                        <View style={[styles.pathNode, { borderColor: folder.accent }]}>{getTypeIcon(resource.type)}</View>
                        {index !== folderResources.length - 1 ? <View style={styles.pathLine} /> : null}
                      </View>
                      <View style={styles.pathContent}>
                        <Text style={styles.resourceTitle}>{resource.title}</Text>
                        <Text style={styles.resourceMeta}>{resource.meta}</Text>
                      </View>
                    </Pressable>
                  ))}
                  {folderResources.length === 0 ? <Text style={styles.emptyText}>No materials in this path yet</Text> : null}
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.sectionTitle}>Code practice lane</Text>
            <Code2 color="#6BE39A" size={18} />
          </View>
          {resources
            .filter((resource) => resource.type === "code")
            .filter((r) => 
               (filterType === "all" || filterType === "code") &&
               (!searchQuery.trim() || r.title.toLowerCase().includes(searchQuery.toLowerCase()) || r.meta.toLowerCase().includes(searchQuery.toLowerCase()))
            )
            .map((resource) => (
            <Pressable key={resource.id} onPress={() => void Linking.openURL(resource.url)} style={styles.codeRow} testID={`library-code-${resource.id}`}>
              <Code2 color="#6BE39A" size={16} />
              <View style={styles.resourceCopy}>
                <Text style={styles.resourceTitle}>{resource.title}</Text>
                <Text style={styles.resourceMeta}>{resource.subject ?? "General"} · {resource.meta}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        {/* Duolingo Learning Path from AI */}
        {learningPath.length > 0 && (
          <View style={styles.card}>
            <View style={styles.headerRow}>
              <View style={styles.headerCopy}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Trophy color="#FFD700" size={18} />
                  <Text style={styles.sectionTitle}>Your Learning Path</Text>
                </View>
                <Text style={styles.subtitle}>AI-generated Duolingo-style path from your syllabus. Tap a lesson to study it.</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: theme === "light" ? "#FFF9C4" : "#1A1A0A", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}>
                <Zap color="#FFD700" size={13} />
                <Text style={{ color: "#FFD700", fontSize: 12, fontWeight: "800" }}>{xp} XP</Text>
              </View>
            </View>
            <LearningPath
              units={learningPath}
              onLessonPress={(lesson, isLocked) => {
                if (isLocked) {
                  // Do nothing or show lock message
                } else {
                  router.push(`/modal?title=${encodeURIComponent(lesson.title)}`);
                }
              }}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
const getStyles = (colors: any, theme: string) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, gap: 14, backgroundColor: colors.background },
  card: { borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, padding: 16, gap: 12 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  headerCopy: { flex: 1, gap: 4 },
  title: { color: colors.text, fontSize: 26, fontWeight: "800" as const },
  subtitle: { color: colors.textMuted, lineHeight: 21, flex: 1 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "700" as const },
  savedPill: { borderRadius: 999, backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 8 },
  savedPillText: { color: colors.textMuted, fontWeight: "600" as const, fontSize: 12 },
  tabsRow: { gap: 10, alignItems: "center" },
  noteTab: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 14, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border, paddingLeft: 12, paddingRight: 8, paddingVertical: 10 },
  noteTabActive: { backgroundColor: colors.card, borderColor: colors.primary },
  noteTabLabelWrap: { minWidth: 90 },
  noteTabText: { color: colors.text, fontWeight: "600" as const },
  noteTabInput: { minWidth: 88, color: colors.text, padding: 0 },
  noteIconButton: { width: 24, height: 24, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  addTabButton: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 14, backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 10 },
  addTabText: { color: colors.text, fontWeight: "600" as const },
  editorShell: { borderRadius: 22, backgroundColor: colors.background, padding: 12, gap: 10 },
  editorOverline: { color: colors.textMuted, fontSize: 12, fontWeight: "700" as const, textTransform: "uppercase" as const },
  noteInput: { minHeight: 280, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, color: colors.text, padding: 16, textAlignVertical: "top" as const, fontSize: 15, lineHeight: 24 },
  noteActions: { flexDirection: "row", gap: 10, justifyContent: "flex-end" },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  input: { flex: 1, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, color: colors.text, paddingHorizontal: 14, paddingVertical: 14 },
  primaryButton: { alignSelf: "flex-start", borderRadius: 14, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 14 },
  primaryButtonText: { color: "#FFF", fontWeight: "700" as const },
  secondaryButton: { borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, paddingHorizontal: 16, paddingVertical: 14 },
  secondaryButtonText: { color: colors.text, fontWeight: "700" as const },
  folderPillsRow: { gap: 10 },
  folderPill: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 10 },
  folderPillText: { color: colors.text, fontWeight: "700" as const, fontSize: 12 },
  typeRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" as const },
  typeChip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 10 },
  typeChipActive: { backgroundColor: colors.card, borderColor: colors.primary },
  typeChipText: { color: colors.text, fontWeight: "700" as const, fontSize: 12 },
  folderAccent: { width: 12, height: 12, borderRadius: 999 },
  pathCard: { borderRadius: 22, backgroundColor: colors.cardAlt, padding: 14, gap: 12 },
  pathHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  pathCircle: { width: 16, height: 16, borderRadius: 999 },
  pathHeaderCopy: { flex: 1, gap: 2 },
  pathSubtitle: { color: colors.textMuted, fontSize: 12 },
  folderTitle: { color: colors.text, fontSize: 18, fontWeight: "700" as const },
  pathRail: { gap: 0 },
  pathStep: { flexDirection: "row", gap: 12 },
  pathNodeColumn: { alignItems: "center" },
  pathNode: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  pathLine: { width: 2, flex: 1, minHeight: 26, backgroundColor: colors.border },
  pathContent: { flex: 1, borderRadius: 16, backgroundColor: colors.card, padding: 12, marginBottom: 10 },
  resourceCopy: { flex: 1, gap: 2 },
  resourceTitle: { color: colors.text, fontWeight: "600" as const },
  resourceMeta: { color: colors.textMuted, fontSize: 12 },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, backgroundColor: colors.cardAlt, padding: 12 },
  emptyText: { color: colors.textMuted },
  urlRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  uploadBtn: { width: 50, height: 50, borderRadius: 14, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border, justifyContent: "center", alignItems: "center" },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  searchInput: { flex: 1, color: colors.text, paddingVertical: 14 },
});
