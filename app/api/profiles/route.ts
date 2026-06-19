import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const profiles = await prisma.profile.findMany({ orderBy: { createdAt: "asc" } });
  return NextResponse.json({ profiles });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const ageMonths = Number(body?.ageMonths);
  const avatar = typeof body?.avatar === "string" && body.avatar ? body.avatar : "🐣";

  if (!name) return NextResponse.json({ error: "Name is required." }, { status: 400 });
  if (!Number.isFinite(ageMonths) || ageMonths < 12 || ageMonths > 144) {
    return NextResponse.json({ error: "Age must be between 1 and 12 years." }, { status: 400 });
  }

  const profile = await prisma.profile.create({
    data: { name, ageMonths: Math.round(ageMonths), avatar },
  });
  return NextResponse.json({ profile }, { status: 201 });
}
