import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSubjects, getSkill, maxDifficulty } from "@/lib/curriculum";
import { pickFocusSkill, StateMap, SkillStatus } from "@/lib/engine";

function maxDifficultyFor(skillId: string): number {
  const skill = getSkill(skillId);
  return skill ? maxDifficulty(skill) : 3;
}

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { profileId: string } }) {
  const profileId = params.profileId;
  const profile = await prisma.profile.findUnique({ where: { id: profileId } });
  if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const states = await prisma.skillState.findMany({ where: { profileId } });
  const attempts = await prisma.attempt.findMany({ where: { profileId } });

  const stateBySkill = new Map(states.map((s) => [s.skillId, s]));
  const map: StateMap = {};
  for (const s of states) map[s.skillId] = { status: s.status as SkillStatus };

  const totalTimeMs = attempts.reduce((sum, a) => sum + a.timeMs, 0);

  const subjects = getSubjects().map((subject) => {
    const focusId = pickFocusSkill(subject, map);
    const skills = subject.skills.map((skill) => {
      const st = stateBySkill.get(skill.id);
      const status = (st?.status as SkillStatus) ?? "not-started";
      const acc = st && st.totalAttempts > 0 ? st.totalCorrect / st.totalAttempts : null;
      return {
        id: skill.id,
        title: skill.title,
        ageBand: skill.ageBand,
        framework: skill.framework,
        status,
        difficulty: st?.difficulty ?? 1,
        maxDifficulty: maxDifficultyFor(skill.id),
        attempts: st?.totalAttempts ?? 0,
        accuracy: acc,
        isFocus: skill.id === focusId,
      };
    });
    const mastered = skills.filter((s) => s.status === "mastered").length;
    const focusSkill = skills.find((s) => s.isFocus) ?? null;
    return {
      id: subject.id,
      title: subject.title,
      emoji: subject.emoji,
      color: subject.color,
      total: skills.length,
      mastered,
      focus: focusSkill ? { id: focusSkill.id, title: focusSkill.title } : null,
      nextSuggestion: focusSkill
        ? `Keep practicing “${focusSkill.title}”.`
        : "All skills mastered — ready for new material!",
      skills,
    };
  });

  return NextResponse.json({
    profile: { id: profile.id, name: profile.name, avatar: profile.avatar, ageMonths: profile.ageMonths },
    totalTimeMinutes: Math.round(totalTimeMs / 60000),
    totalAttempts: attempts.length,
    subjects,
  });
}
