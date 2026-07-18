"use client";

import React, { createContext, useEffect, useState, ReactNode } from 'react';

interface ThemeContextProps {
  darkMode: boolean;
  toggle: () => void;
}

export const ThemeContext = createContext<ThemeContextProps>({
  darkMode: false,
  toggle: () => {}
});

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [darkMode, setDarkMode] = useState<boolean>(false);

  useEffect(() => {
    // Load preference from localStorage
    const stored = localStorage.getItem('theme');
    if (stored === 'dark') setDarkMode(true);
    else if (stored === 'light') setDarkMode(false);
    else {
      // Default to system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setDarkMode(prefersDark);
    }
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    if (darkMode) html.classList.add('dark');
    else html.classList.remove('dark');
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggle = () => setDarkMode(!darkMode);

  return (
    <ThemeContext.Provider value={{ darkMode, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
};
