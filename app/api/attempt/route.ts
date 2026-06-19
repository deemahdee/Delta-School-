import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSkill } from "@/lib/curriculum";
import {
  applyAttempt,
  prerequisiteToRevisit,
  EngineState,
  SkillStatus,
  StateMap,
} from "@/lib/engine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const profileId = String(body?.profileId ?? "");
  const skillId = String(body?.skillId ?? "");
  const correct = Boolean(body?.correct);
  const difficulty = Number(body?.difficulty) || 1;
  const timeMs = Math.max(0, Math.min(600000, Number(body?.timeMs) || 0));

  const skill = getSkill(skillId);
  if (!skill) return NextResponse.json({ error: "Unknown skill" }, { status: 404 });
  const profile = await prisma.profile.findUnique({ where: { id: profileId } });
  if (!profile) return NextResponse.json({ error: "Unknown profile" }, { status: 404 });

  // Current state (create-on-first-attempt).
  const existing = await prisma.skillState.findUnique({
    where: { profileId_skillId: { profileId, skillId } },
  });

  const state: EngineState = {
    skillId,
    status: (existing?.status as SkillStatus) ?? "learning",
    difficulty: existing?.difficulty ?? difficulty,
    totalAttempts: existing?.totalAttempts ?? 0,
    totalCorrect: existing?.totalCorrect ?? 0,
    recentResults: existing?.recentResults ?? [],
  };

  const outcome = applyAttempt(state, correct);

  // Persist the attempt (for history + time-on-task) and the updated skill state.
  await prisma.attempt.create({
    data: { profileId, skillId, difficulty, correct, timeMs },
  });

  await prisma.skillState.upsert({
    where: { profileId_skillId: { profileId, skillId } },
    create: {
      profileId,
      skillId,
      status: outcome.status,
      difficulty: outcome.difficulty,
      totalAttempts: outcome.totalAttempts,
      totalCorrect: outcome.totalCorrect,
      recentResults: outcome.recentResults,
      masteredAt: outcome.masteredAt,
    },
    update: {
      status: outcome.status,
      difficulty: outcome.difficulty,
      totalAttempts: outcome.totalAttempts,
      totalCorrect: outcome.totalCorrect,
      recentResults: outcome.recentResults,
      ...(outcome.masteredAt ? { masteredAt: outcome.masteredAt } : {}),
    },
  });

  // Struggling at the easiest level → re-open a prerequisite so the child can
  // shore up the foundation before returning to this skill.
  let revisitSkillId: string | null = null;
  if (outcome.steppedBack) {
    const states = await prisma.skillState.findMany({ where: { profileId } });
    const map: StateMap = {};
    for (const s of states) map[s.skillId] = { status: s.status as SkillStatus };
    revisitSkillId = prerequisiteToRevisit(skillId, map);
    if (revisitSkillId) {
      await prisma.skillState.upsert({
        where: { profileId_skillId: { profileId, skillId: revisitSkillId } },
        create: { profileId, skillId: revisitSkillId, status: "learning", difficulty: 1, recentResults: [] },
        update: { status: "learning", recentResults: [] },
      });
    }
  }

  return NextResponse.json({
    correct,
    accuracy: outcome.accuracy,
    status: outcome.status,
    difficulty: outcome.difficulty,
    leveledUp: outcome.leveledUp,
    droppedLevel: outcome.droppedLevel,
    reteach: outcome.reteach,
    mastered: outcome.status === "mastered",
    steppedBack: outcome.steppedBack,
    revisitSkillId,
  });
}
