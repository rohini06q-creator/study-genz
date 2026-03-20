import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <View style={styles.container}>
        <Text style={styles.title}>That page is missing.</Text>
        <Text style={styles.subtitle}>Go back to your planner dashboard.</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Open dashboard</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#07111F",
    padding: 20,
    gap: 10,
  },
  title: {
    color: "#F5F8FC",
    fontSize: 24,
    fontWeight: "700",
  },
  subtitle: {
    color: "#7E94B2",
    fontSize: 14,
  },
  link: {
    marginTop: 10,
    backgroundColor: "#89C2FF",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  linkText: {
    color: "#08101D",
    fontWeight: "700",
  },
});
