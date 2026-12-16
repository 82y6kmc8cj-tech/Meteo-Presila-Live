import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { calculatePresilaSolarTimes, SolarTimes } from '../utils/solarCalculator';

export type ThemeMode = 'auto' | 'light' | 'dark';

interface ThemeContextType {
  themeMode: ThemeMode;
  isDarkMode: boolean;
  isDaytime: boolean;
  solarTimes: SolarTimes;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  cycleThemeMode: () => void;
  resetToAuto: () => void;
}

const THEME_STORAGE_KEY = 'meteo_presila_theme_mode';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Stored mode: 'auto' (default solare), 'light', 'dark'
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null;
      if (stored === 'auto' || stored === 'light' || stored === 'dark') {
        return stored;
      }
    }
    return 'auto';
  });

  // Current clock ticker for accurate sunrise/sunset check every 30 seconds
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDate(new Date());
    }, 30000); // Check every 30 seconds
    return () => clearInterval(timer);
  }, []);

  // Solar calculation for Casole Bruzio / Celico (39.30°N, 16.35°E)
  const solarTimes = useMemo(() => {
    return calculatePresilaSolarTimes(currentDate);
  }, [currentDate]);

  // Determine active dark mode:
  // If 'auto': Day -> Light (#FFFFFF / #F5F7FA), Night -> Dark (#0F172A / #090D16)
  // If 'light': false
  // If 'dark': true
  const isDarkMode = useMemo(() => {
    if (themeMode === 'light') return false;
    if (themeMode === 'dark') return true;
    // Mode 'auto': daytime is light, nighttime is dark
    return !solarTimes.isDaytime;
  }, [themeMode, solarTimes.isDaytime]);

  // Persist preference to localStorage
  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (e) {
      console.warn('Impossibile salvare preferenza tema:', e);
    }
  }, []);

  // Simple toggle between light and dark (sets explicit override)
  const toggleTheme = useCallback(() => {
    setThemeMode(isDarkMode ? 'light' : 'dark');
  }, [isDarkMode, setThemeMode]);

  // Reset to automatic astronomical solar mode
  const resetToAuto = useCallback(() => {
    setThemeMode('auto');
  }, [setThemeMode]);

  // 3-way cycle: Auto (Solare) -> Light -> Dark -> Auto
  const cycleThemeMode = useCallback(() => {
    setThemeModeState(prev => {
      const nextMode: ThemeMode =
        prev === 'auto' ? (isDarkMode ? 'light' : 'dark') : prev === 'light' ? 'dark' : 'auto';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextMode);
      } catch (e) {
        console.warn('Impossibile salvare preferenza tema:', e);
      }
      return nextMode;
    });
  }, [isDarkMode]);

  // Apply CSS class to html and body, and sync meta theme-color
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    const body = document.body;

    if (isDarkMode) {
      root.classList.remove('light-theme');
      root.classList.add('dark-theme', 'dark');
      body.classList.remove('light-theme');
      body.classList.add('dark-theme', 'dark');
    } else {
      root.classList.remove('dark-theme', 'dark');
      root.classList.add('light-theme');
      body.classList.remove('dark-theme', 'dark');
      body.classList.add('light-theme');
    }

    // Aggiorna meta theme-color per la barra di navigazione del browser / iOS Safari
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', isDarkMode ? '#090d16' : '#f5f7fa');
    }
  }, [isDarkMode]);

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        isDarkMode,
        isDaytime: solarTimes.isDaytime,
        solarTimes,
        setThemeMode,
        toggleTheme,
        cycleThemeMode,
        resetToAuto
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme deve essere utilizzato all\'interno di un ThemeProvider');
  }
  return context;
};
