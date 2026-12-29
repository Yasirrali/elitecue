"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_SETTINGS, type ClubSettings } from "@/lib/club-settings";

const ClubSettingsContext = createContext<ClubSettings>(DEFAULT_SETTINGS);

export function useClubSettings() {
  return useContext(ClubSettingsContext);
}

export function ClubSettingsProvider({ settings, children }: { settings: ClubSettings; children: ReactNode }) {
  return <ClubSettingsContext.Provider value={settings}>{children}</ClubSettingsContext.Provider>;
}
