// Central Roll Number Configuration:
// Set your actual college roll number below (or via VITE_ROLL_NUMBER) to display it
// on the landing page and student profile header across all sessions.
export const INSTITUTION_ROLL_NUMBER =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_ROLL_NUMBER) ||
  "";

export function resolveDisplayRollNumber(activeStudent, isGuest) {
  const configured = String(INSTITUTION_ROLL_NUMBER || "").trim();
  if (configured) return configured;
  if (!isGuest && activeStudent?.rollNumber) return activeStudent.rollNumber;
  return null;
}

export const STORAGE_KEY = "skillswap_platform_state_v1";
export const STARTING_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export const CATEGORIES = [
  "Programming",
  "Design",
  "Data & Math",
  "Languages",
  "Music",
  "Career & Prep",
];

export const LEVELS = ["Beginner", "Intermediate", "Advanced"];
export const DURATIONS = [30, 60];

export const SEMESTERS = [
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8",
];
