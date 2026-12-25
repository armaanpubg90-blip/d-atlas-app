/**
 * Where wellness records come from.
 *
 * Every sleep and activity record carries a `source` and an optional `external_id`
 * (unique per user and source), so a future importer can write records from a device
 * without creating duplicates or overwriting what was typed in by hand.
 *
 * Only "manual" is active. Android Health Connect is a native Android API that a
 * website cannot read; it needs an Android app with the Health Connect permissions.
 * A smartwatch such as the Zero Luna would reach D-Atlas through Health Connect, if
 * its companion app writes there. Nothing here simulates a sync.
 */
export type WellnessSourceId = "manual" | "health_connect";

export interface WellnessSource {
  id: WellnessSourceId;
  name: string;
  available: boolean;
  description: string;
}

export const WELLNESS_SOURCES: WellnessSource[] = [
  { id: "manual", name: "Manual entry", available: true, description: "Records you type in yourself." },
  {
    id: "health_connect",
    name: "Android Health Connect",
    available: false,
    description:
      "Not connected. Reading Health Connect, and watches that write to it such as the Zero Luna, needs an Android app. Your records are already stored in a way that supports it later.",
  },
];

/** Shape an importer must produce for one night of sleep. */
export interface ImportedSleep {
  source: WellnessSourceId;
  external_id: string;
  sleep_date: string;
  hours: number;
  bedtime?: string;
  wake_time?: string;
}

/** Shape an importer must produce for one activity or exercise session. */
export interface ImportedActivity {
  source: WellnessSourceId;
  external_id: string;
  activity_date: string;
  kind: "activity" | "exercise";
  activity_type: string;
  duration_minutes: number;
  steps?: number;
  distance_km?: number;
}
