import { getSkill, getSubject, maxDifficulty, Subject } from "@/lib/curriculum";

// ---- Tunable mastery policy ----------------------------------------------
export const WINDOW = 5; // rolling window of recent attempts
export const MIN_ATTEMPTS = 4; // need at least this many before advancing
export const ADVANCE_THRESHOLD = 0.8; // 80%+ over the window → advance
export const STRUGGLE_THRESHOLD = 0.5; // <50% → re-teach / drop a level

export type SkillStatus = "not-started" | "learning" | "mastered";

export interface EngineState {
  skillId: string;
  status: SkillStatus;
  difficulty: number;
  totalAttempts: number;
  totalCorrect: number;
  recentResults: number[];
}

export interface AttemptOutcome {
  recentResults: number[];
  difficulty: number;
  status: SkillStatus;
  totalAttempts: number;
  totalCorrect: number;
  masteredAt: Date | null;
  accuracy: number; // accuracy over the (post-attempt) window
  leveledUp: boolean;
  droppedLevel: boolean;
  reteach: boolean;
  steppedBack: boolean; // struggling at the floor → revisit a prerequisite
}

export function windowAccuracy(recent: number[]): number {
  if (recent.length === 0) return 0;
  return recent.reduce((a, b) => a + b, 0) / recent.length;
}

/**
 * Core mastery logic. Pure function — given the current state and whether the
 * latest answer was correct, returns the updated state plus what changed.
 * Gating is on demonstrated mastery, never on time.
 */
export function applyAttempt(state: EngineState, correct: boolean): AttemptOutcome {
  const skill = getSkill(state.skillId);
  const maxD = skill ? maxDifficulty(skill) : 3;

  let recent = [...state.recentResults, correct ? 1 : 0].slice(-WINDOW);
  let difficulty = state.difficulty;
  let status: SkillStatus = state.status === "not-started" ? "learning" : state.status;
  let masteredAt: Date | null = null;
  let leveledUp = false;
  let droppedLevel = false;
  let reteach = false;
  let steppedBack = false;

  const totalAttempts = state.totalAttempts + 1;
  const totalCorrect = state.totalCorrect + (correct ? 1 : 0);

  const acc = windowAccuracy(recent);

  if (recent.length >= MIN_ATTEMPTS) {
    if (acc >= ADVANCE_THRESHOLD) {
      if (difficulty < maxD) {
        // Consistent success → raise difficulty within the skill; fresh window.
        difficulty += 1;
        leveledUp = true;
        recent = [];
      } else {
        // Top difficulty sustained at 80%+ → mastered.
        status = "mastered";
        masteredAt = new Date();
      }
    } else if (acc < STRUGGLE_THRESHOLD) {
      if (difficulty > 1) {
        // Struggling → re-teach at an easier level; fresh window.
        difficulty -= 1;
        droppedLevel = true;
        reteach = true;
        recent = [];
      } else {
        // Struggling at the easiest level → revisit the prerequisite chain.
        steppedBack = true;
        reteach = true;
        recent = [];
      }
    }
  }

  return {
    recentResults: recent,
    difficulty,
    status,
    totalAttempts,
    totalCorrect,
    masteredAt,
    accuracy: acc,
    leveledUp,
    droppedLevel,
    reteach,
    steppedBack,
  };
}

// ---- Skill availability & focus selection ---------------------------------

export type StateMap = Record<string, { status: SkillStatus }>;

function isMastered(map: StateMap, skillId: string): boolean {
  return map[skillId]?.status === "mastered";
}

export function prerequisitesMet(map: StateMap, skillId: string): boolean {
  const skill = getSkill(skillId);
  if (!skill) return false;
  return skill.prerequisites.every((p) => isMastered(map, p));
}

/**
 * The next skill the child should work on in a subject: the first skill (in
 * ladder order) whose prerequisites are all mastered and which isn't mastered
 * yet. Returns null when the whole subject is mastered.
 */
export function pickFocusSkill(subject: Subject, map: StateMap): string | null {
  for (const skill of subject.skills) {
    if (isMastered(map, skill.id)) continue;
    if (prerequisitesMet(map, skill.id)) return skill.id;
  }
  return null;
}

/** The deepest mastered prerequisite to revisit when a child is stuck at the floor. */
export function prerequisiteToRevisit(skillId: string, map: StateMap): string | null {
  const skill = getSkill(skillId);
  if (!skill || skill.prerequisites.length === 0) return null;
  // Prefer a mastered prerequisite (so we re-open it); fall back to the first.
  const mastered = skill.prerequisites.find((p) => isMastered(map, p));
  return mastered ?? skill.prerequisites[0];
}

export function subjectProgress(subject: Subject, map: StateMap): {
  total: number;
  mastered: number;
} {
  const total = subject.skills.length;
  const mastered = subject.skills.filter((s) => isMastered(map, s.id)).length;
  return { total, mastered };
}

export function getSubjectSafe(id: string): Subject | undefined {
  return getSubject(id);
}
