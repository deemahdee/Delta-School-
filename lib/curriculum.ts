import mathJson from "@/curriculum/math.json";
import readingJson from "@/curriculum/reading.json";

// ---- Types ----------------------------------------------------------------

export type AgeBand = "2-3" | "4-5";

export interface Skill {
  id: string;
  title: string;
  ageBand: AgeBand;
  prerequisites: string[];
  framework: string;
  activityType: string;
  // Per-difficulty parameters (index 0 = difficulty level 1). Shape varies by activityType.
  levels: Record<string, unknown>[];
  // Activity-specific extra config (item pools, letter sets, etc.).
  [key: string]: unknown;
}

export interface Subject {
  id: string;
  title: string;
  emoji: string;
  color: string;
  skills: Skill[];
}

// ---- Registry -------------------------------------------------------------
// Add a subject by dropping a JSON file in /curriculum and registering it here.

const SUBJECTS: Subject[] = [mathJson as Subject, readingJson as Subject];

export function getSubjects(): Subject[] {
  return SUBJECTS;
}

export function getSubject(id: string): Subject | undefined {
  return SUBJECTS.find((s) => s.id === id);
}

export function getSkill(skillId: string): Skill | undefined {
  for (const subject of SUBJECTS) {
    const skill = subject.skills.find((sk) => sk.id === skillId);
    if (skill) return skill;
  }
  return undefined;
}

export function getSubjectForSkill(skillId: string): Subject | undefined {
  return SUBJECTS.find((s) => s.skills.some((sk) => sk.id === skillId));
}

export function maxDifficulty(skill: Skill): number {
  return Math.max(1, skill.levels.length);
}

// Skills appropriate to start for an age (in months). The 2–3 band starts ~24–47mo.
export function ageBandForMonths(ageMonths: number): AgeBand {
  return ageMonths < 48 ? "2-3" : "4-5";
}
