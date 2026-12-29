import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DEFAULT_SETTINGS, parseSettings, type ClubSettings } from "@/lib/club-settings";
import { getSupabaseAdmin } from "@/lib/supabase";

export const SETTINGS_TAG = "club-settings";

/** Straight from the database. Use this wherever a price or rule is enforced. */
export async function readClubSettings(): Promise<ClubSettings> {
  const { data, error } = await getSupabaseAdmin()
    .from("settings")
    .select("pricing_rules,opening_hours")
    .eq("id", "club")
    .maybeSingle();
  if (error) throw error;
  return parseSettings(data);
}

/** Cached for page rendering. Saving settings clears it. */
export async function getClubSettings(): Promise<ClubSettings> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  try {
    const settings = await readClubSettings();
    cacheLife("hours");
    return settings;
  } catch (error) {
    console.error("Unable to read club settings, using defaults", error);
    cacheLife("minutes");
    return DEFAULT_SETTINGS;
  }
}
