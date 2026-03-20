import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeType = "dark" | "light";

interface ThemeContextState {
  theme: ThemeType;
  toggleTheme: () => void;
  colors: Record<string, string>;
}

const darkColors = {
  background: "#07111F",
  card: "#0D1828",
  cardAlt: "#101A2A",
  text: "#F5F8FC",
  textMuted: "#7E94B2",
  border: "#22324D",
  primary: "#89C2FF",
  success: "#6BE39A",
  warning: "#F4B466",
  danger: "#FF8B8B",
};

const lightColors = {
  background: "#F7F9FC",
  card: "#FFFFFF",
  cardAlt: "#F0F4F8",
  text: "#0D1828",
  textMuted: "#5F769B",
  border: "#D1DDE8",
  primary: "#2F80ED",
  success: "#219653",
  warning: "#F2994A",
  danger: "#EB5757",
};

const ThemeContext = createContext<ThemeContextState>({
  theme: "dark",
  toggleTheme: () => {},
  colors: darkColors,
});

export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeType>("dark");

  useEffect(() => {
    AsyncStorage.getItem("app-theme").then((saved) => {
      if (saved === "light" || saved === "dark") setTheme(saved);
    });
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      AsyncStorage.setItem("app-theme", next);
      return next;
    });
  };

  const colors = theme === "dark" ? darkColors : lightColors;

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, colors }}>
      {children}
    </ThemeContext.Provider>
  );
}
