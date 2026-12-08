"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export type Theme = "dark" | "light";

interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  isDarkOnly: boolean;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/**
 * Routes where the light theme is strictly prohibited and the UI must
 * remain in the default LeadLens dark theme (e.g. login, onboarding, setup, 
 * getting started, organization profile, designations, users, tree-view, teams, 
 * permissions, plans, change-password).
 */
const DARK_ONLY_ROUTES = [
  "/login",
  "/onboarding",
  "/getting-started",
  "/setup",
  "/change-password",
  "/inactive",
];

export const isDarkOnlyRoute = (pathname: string | null): boolean => {
  if (!pathname) return false;
  const path = pathname.toLowerCase();
  return DARK_ONLY_ROUTES.some((route) => path === route || path.startsWith(`${route}/`));
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [savedTheme, setSavedTheme] = useState<Theme>("dark");
  const [mounted, setMounted] = useState<boolean>(false);

  // Load saved theme preference on initial mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("leadlens_theme") as Theme | null;
      if (stored === "light" || stored === "dark") {
        setSavedTheme(stored);
      } else {
        setSavedTheme("dark");
      }
    } catch {
      setSavedTheme("dark");
    }
    setMounted(true);
  }, []);

  const applyTheme = (t: Theme) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (t === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
      root.setAttribute("data-theme", "dark");
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
      root.setAttribute("data-theme", "light");
    }
  };

  // Synchronize documentElement theme whenever pathname or saved theme changes
  useEffect(() => {
    const isExcluded = isDarkOnlyRoute(pathname);
    const effectiveTheme: Theme = isExcluded ? "dark" : savedTheme;
    applyTheme(effectiveTheme);
  }, [pathname, savedTheme]);

  const setTheme = (newTheme: Theme) => {
    setSavedTheme(newTheme);
    try {
      localStorage.setItem("leadlens_theme", newTheme);
    } catch (e) {
      console.error(e);
    }
    // Only apply immediately to the DOM if current route is allowed
    if (!isDarkOnlyRoute(pathname)) {
      applyTheme(newTheme);
    }
  };

  const toggleTheme = () => {
    if (isDarkOnlyRoute(pathname)) return;
    const nextTheme: Theme = savedTheme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
  };

  const isExcluded = isDarkOnlyRoute(pathname);
  const currentActiveTheme: Theme = isExcluded ? "dark" : savedTheme;

  return (
    <ThemeContext.Provider
      value={{
        theme: currentActiveTheme,
        isDark: currentActiveTheme === "dark",
        isDarkOnly: isExcluded,
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
