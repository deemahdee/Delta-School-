import { NextRequest, NextResponse } from "next/server";
import { tutorStream, TutorContext, TutorKind } from "@/lib/anthropic";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const ctx: TutorContext = {
    kind: (["hint", "explain", "intro"].includes(body.kind) ? body.kind : "hint") as TutorKind,
    childName: String(body.childName ?? "friend"),
    ageMonths: Number(body.ageMonths) || 48,
    subjectTitle: String(body.subjectTitle ?? ""),
    skillTitle: String(body.skillTitle ?? ""),
    questionPrompt: String(body.questionPrompt ?? ""),
    hintSeed: String(body.hintSeed ?? "Let's look at it together."),
    recentAccuracy: Number(body.recentAccuracy) || 0,
    attemptsOnSkill: Number(body.attemptsOnSkill) || 0,
    lastWrong: body.lastWrong ? String(body.lastWrong) : undefined,
  };

  const stream = await tutorStream(ctx);

  // No API key configured → return the static seed so the session never breaks.
  if (!stream) {
    return new Response(ctx.hintSeed, {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
