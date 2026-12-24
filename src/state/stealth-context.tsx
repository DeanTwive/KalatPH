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

interface SetStealthOptions {
  /** Mark this change as an explicit user override for the current browser session (default: true). */
  markSessionOverride?: boolean;
}

interface StealthContextValue {
  isStealth: boolean;
  hasSessionOverride: boolean;
  toggleStealth: () => void;
  setStealth: (next: boolean, opts?: SetStealthOptions) => void;
}

const StealthContext = createContext<StealthContextValue | null>(null);
const STORAGE_KEY = "kalat_stealth";
const SESSION_OVERRIDE_KEY = "kalat_stealth_override";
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

function safeReadSessionOverride(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_OVERRIDE_KEY) === "1";
  } catch {
    return false;
  }
}

function safeWriteSessionOverride(): void {
  try {
    window.sessionStorage.setItem(SESSION_OVERRIDE_KEY, "1");
  } catch {
    // ignore private-browsing storage restriction
  }
}

export function StealthProvider({ children }: { children: React.ReactNode }) {
  const [isStealth, setIsStealth] = useState(false);
  const [hasSessionOverride, setHasSessionOverride] = useState(false);
  const hydratedRef = useRef(false);
  const shouldPersistRef = useRef(false);

  // Effect 1: hydrate stored Stealth preference without overwriting frame-0 DOM attribute
  useEffect(() => {
    const stored = safeReadStealth();
    const overridden = safeReadSessionOverride();
    hydratedRef.current = true;
    setHasSessionOverride(overridden);
    setIsStealth(stored);
  }, []);

  // Effect 2: sync DOM + tab title + localStorage ONLY after initial hydration
  useEffect(() => {
    if (!hydratedRef.current) return;
    document.documentElement.dataset.stealth = isStealth ? "true" : "false";
    document.title = isStealth ? STEALTH_TITLE : NORMAL_TITLE;
    if (shouldPersistRef.current) {
      safeWriteStealth(isStealth);
    }
  }, [isStealth]);

  // Global panic shortcuts:
  // - Ctrl + Shift + B / Meta + Shift + B: triggers everywhere, including inside inputs/textareas
  // - Shift + B: triggers outside editable inputs
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.repeat) return;
      const isBKey = e.key.toLowerCase() === "b" || e.code === "KeyB";
      if (!e.shiftKey || !isBKey) return;

      const isGlobalPanicCombo = e.ctrlKey || e.metaKey;
      if (!isGlobalPanicCombo) {
        if (e.altKey) return;
        const target = e.target as HTMLElement | null;
        const isEditable =
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable);
        if (isEditable) return;
      }

      e.preventDefault();
      hydratedRef.current = true;
      shouldPersistRef.current = true;
      safeWriteSessionOverride();
      setHasSessionOverride(true);
      setIsStealth((prev) => !prev);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleStealth = useCallback(() => {
    hydratedRef.current = true;
    shouldPersistRef.current = true;
    safeWriteSessionOverride();
    setHasSessionOverride(true);
    setIsStealth((prev) => !prev);
  }, []);

  const setStealth = useCallback((next: boolean, opts?: SetStealthOptions) => {
    hydratedRef.current = true;
    shouldPersistRef.current = true;
    if (opts?.markSessionOverride !== false) {
      safeWriteSessionOverride();
      setHasSessionOverride(true);
    }
    setIsStealth(next);
  }, []);

  const value = useMemo(
    () => ({ isStealth, hasSessionOverride, toggleStealth, setStealth }),
    [isStealth, hasSessionOverride, toggleStealth, setStealth]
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
