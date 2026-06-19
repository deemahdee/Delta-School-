import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const profile = await prisma.profile.findUnique({ where: { id: params.id } });
  if (!profile) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ profile });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => null);
  const data: { name?: string; ageMonths?: number; avatar?: string } = {};

  if (typeof body?.name === "string" && body.name.trim()) data.name = body.name.trim();
  if (body?.ageMonths !== undefined) {
    const m = Number(body.ageMonths);
    if (!Number.isFinite(m) || m < 12 || m > 144) {
      return NextResponse.json({ error: "Age must be between 1 and 12 years." }, { status: 400 });
    }
    data.ageMonths = Math.round(m);
  }
  if (typeof body?.avatar === "string" && body.avatar) data.avatar = body.avatar;

  const profile = await prisma.profile.update({ where: { id: params.id }, data });
  return NextResponse.json({ profile });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  await prisma.profile.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
