"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSpeech } from "@/hooks/useSpeech";

interface SubjectCard {
  id: string;
  title: string;
  emoji: string;
  color: string;
  total: number;
  mastered: number;
}
interface Dash {
  profile: { id: string; name: string; avatar: string };
  subjects: SubjectCard[];
}

export default function SubjectSelect() {
  const params = useParams<{ profileId: string }>();
  const router = useRouter();
  const { speak } = useSpeech();
  const [data, setData] = useState<Dash | null>(null);

  useEffect(() => {
    fetch(`/api/dashboard/${params.profileId}`)
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        if (d?.profile?.name) speak(`Hi ${d.profile.name}! What do you want to learn?`);
      })
      .catch(() => setData(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.profileId]);

  if (!data?.profile) {
    return <main className="min-h-screen flex items-center justify-center text-2xl text-slate-400">Loading…</main>;
  }

  return (
    <main className="min-h-screen px-6 py-10 flex flex-col items-center">
      <button onClick={() => router.push("/")} className="self-start text-lg text-slate-400 mb-6">
        ← Home
      </button>

      <div className="text-7xl mb-2 animate-floaty">{data.profile.avatar}</div>
      <h1 className="text-4xl font-extrabold text-grape mb-1">Hi {data.profile.name}!</h1>
      <p className="text-xl text-slate-500 mb-10">What do you want to learn?</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl">
        {data.subjects.map((s) => (
          <button
            key={s.id}
            onClick={() => router.push(`/learn/${params.profileId}/${s.id}`)}
            className="tap-card text-white p-8 flex flex-col items-center hover:scale-[1.03]"
            style={{ backgroundColor: s.color }}
          >
            <span className="text-8xl mb-3">{s.emoji}</span>
            <span className="text-3xl font-extrabold">{s.title}</span>
            <span className="mt-3 text-lg bg-white/25 rounded-full px-4 py-1">
              {s.mastered} / {s.total} stars ⭐
            </span>
          </button>
        ))}
      </div>
    </main>
  );
}
