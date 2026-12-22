"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

interface StealthContextValue {
  isStealth: boolean;
  toggleStealth: () => void;
  setStealth: (next: boolean) => void;
}

const StealthContext = createContext<StealthContextValue | null>(null);
const STORAGE_KEY = "kalat_stealth";
const NORMAL_TITLE = "KalatPH — Modern 18+ Filipino Community";
const STEALTH_TITLE = "Notes — Workspace";

function safeReadStealth(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function safeWriteStealth(val: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, val ? "1" : "0");
  } catch {
    // ignore private-browsing storage restriction
  }
}

export function StealthProvider({ children }: { children: React.ReactNode }) {
  const [isStealth, setIsStealth] = useState(false);
  const hydratedRef = useRef(false);

  // Effect 1: hydrate stored Stealth preference without overwriting frame-0 DOM attribute
  useEffect(() => {
    const stored = safeReadStealth();
    hydratedRef.current = true;
    setIsStealth(stored);
  }, []);

  // Effect 2: sync DOM + tab title + localStorage ONLY after initial hydration
  useEffect(() => {
    if (!hydratedRef.current) return;
    document.documentElement.dataset.stealth = isStealth ? "true" : "false";
    document.title = isStealth ? STEALTH_TITLE : NORMAL_TITLE;
    safeWriteStealth(isStealth);
  }, [isStealth]);

  // Global Shift + B keyboard panic shortcut
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isEditable) return;

      if (e.shiftKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setIsStealth((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleStealth = useCallback(() => {
    hydratedRef.current = true;
    setIsStealth((prev) => !prev);
  }, []);

  const setStealth = useCallback((next: boolean) => {
    hydratedRef.current = true;
    setIsStealth(next);
  }, []);

  const value = useMemo(
    () => ({ isStealth, toggleStealth, setStealth }),
    [isStealth, toggleStealth, setStealth]
  );

  return (
    <StealthContext.Provider value={value}>{children}</StealthContext.Provider>
  );
}

export function useStealth(): StealthContextValue {
  const ctx = useContext(StealthContext);
  if (!ctx) throw new Error("useStealth must be used within StealthProvider");
  return ctx;
}
