import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSubject, getSkill } from "@/lib/curriculum";
import { pickFocusSkill, subjectProgress, StateMap, SkillStatus } from "@/lib/engine";
import { generateQuestion } from "@/lib/activities";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const profileId = req.nextUrl.searchParams.get("profileId") ?? "";
  const subjectId = req.nextUrl.searchParams.get("subject") ?? "";

  const subject = getSubject(subjectId);
  if (!subject) return NextResponse.json({ error: "Unknown subject" }, { status: 404 });

  const profile = await prisma.profile.findUnique({ where: { id: profileId } });
  if (!profile) return NextResponse.json({ error: "Unknown profile" }, { status: 404 });

  const states = await prisma.skillState.findMany({ where: { profileId } });
  const map: StateMap = {};
  for (const s of states) map[s.skillId] = { status: s.status as SkillStatus };

  const progress = subjectProgress(subject, map);
  const focusId = pickFocusSkill(subject, map);

  if (!focusId) {
    return NextResponse.json({
      done: true,
      subject: { id: subject.id, title: subject.title, emoji: subject.emoji, color: subject.color },
      progress,
    });
  }

  const skill = getSkill(focusId)!;
  const difficulty = states.find((s) => s.skillId === focusId)?.difficulty ?? 1;
  const question = generateQuestion(skill, difficulty);

  return NextResponse.json({
    done: false,
    subject: { id: subject.id, title: subject.title, emoji: subject.emoji, color: subject.color },
    skill: { id: skill.id, title: skill.title, framework: skill.framework },
    difficulty,
    question,
    progress,
  });
}
