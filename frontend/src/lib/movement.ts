export type MovementStatus = "green" | "orange" | "red";

export const MOVEMENT = {
  green: { label: "Moving well", description: "Load recorded in the last 15 minutes" },
  orange: { label: "Moderate movement", description: "Last load 15–60 minutes ago" },
  red: { label: "Low movement", description: "No load in the last 60 minutes" },
} as const;

export function movementStatus(lastAt: string | null, now: number): MovementStatus {
  if (!lastAt) return "red";
  const age = (now - new Date(lastAt).getTime()) / 60_000;
  if (age <= 15) return "green";
  if (age <= 60) return "orange";
  return "red";
}
