"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface SkillRow {
  id: string;
  title: string;
  ageBand: string;
  framework: string;
  status: "not-started" | "learning" | "mastered";
  difficulty: number;
  maxDifficulty: number;
  attempts: number;
  accuracy: number | null;
  isFocus: boolean;
}
interface SubjectRow {
  id: string;
  title: string;
  emoji: string;
  color: string;
  total: number;
  mastered: number;
  focus: { id: string; title: string } | null;
  nextSuggestion: string;
  skills: SkillRow[];
}
interface Dashboard {
  profile: { id: string; name: string; avatar: string; ageMonths: number };
  totalTimeMinutes: number;
  totalAttempts: number;
  subjects: SubjectRow[];
}
interface Profile {
  id: string;
  name: string;
  avatar: string;
  ageMonths: number;
}

const STATUS_STYLE: Record<string, string> = {
  mastered: "bg-grass/20 text-green-700",
  learning: "bg-sunshine/30 text-yellow-800",
  "not-started": "bg-slate-100 text-slate-400",
};
const STATUS_LABEL: Record<string, string> = {
  mastered: "Mastered",
  learning: "Learning",
  "not-started": "Not started",
};

export default function ParentDashboard() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [dash, setDash] = useState<Dashboard | null>(null);

  useEffect(() => {
    fetch("/api/profiles")
      .then((r) => r.json())
      .then((d) => {
        setProfiles(d.profiles ?? []);
        if (d.profiles?.[0]) setSelected(d.profiles[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selected) return;
    setDash(null);
    fetch(`/api/dashboard/${selected}`)
      .then((r) => r.json())
      .then(setDash)
      .catch(() => {});
  }, [selected]);

  return (
    <main className="min-h-screen px-5 py-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-extrabold text-grape">Parent dashboard</h1>
        <button onClick={() => router.push("/")} className="text-slate-400 underline">
          ← Back to kids
        </button>
      </div>

      {/* child picker */}
      <div className="flex gap-3 flex-wrap mb-8">
        {profiles.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelected(p.id)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-lg font-bold shadow ${
              selected === p.id ? "bg-grape text-white" : "bg-white text-slate-600"
            }`}
          >
            <span className="text-2xl">{p.avatar}</span> {p.name}
          </button>
        ))}
        {profiles.length === 0 && <p className="text-slate-400 text-lg">No children yet.</p>}
      </div>

      {!dash && selected && <p className="text-slate-400 text-xl">Loading…</p>}

      {dash && (
        <>
          {/* summary cards */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <SummaryCard label="Time on task" value={`${dash.totalTimeMinutes} min`} />
            <SummaryCard label="Total questions" value={String(dash.totalAttempts)} />
            <SummaryCard
              label="Skills mastered"
              value={`${dash.subjects.reduce((a, s) => a + s.mastered, 0)} / ${dash.subjects.reduce(
                (a, s) => a + s.total,
                0
              )}`}
            />
          </div>

          {dash.subjects.map((subject) => (
            <section key={subject.id} className="mb-10">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-4xl">{subject.emoji}</span>
                <h2 className="text-2xl font-extrabold" style={{ color: subject.color }}>
                  {subject.title}
                </h2>
                <span className="text-slate-400 text-lg">
                  {subject.mastered}/{subject.total} mastered
                </span>
              </div>

              {/* progress bar */}
              <div className="h-4 bg-slate-100 rounded-full overflow-hidden mb-3">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${(subject.mastered / subject.total) * 100}%`,
                    backgroundColor: subject.color,
                  }}
                />
              </div>

              <p className="text-slate-600 mb-4">
                <span className="font-bold">Current focus & next step:</span> {subject.nextSuggestion}
              </p>

              <div className="space-y-2">
                {subject.skills.map((sk) => (
                  <div
                    key={sk.id}
                    className={`bg-white rounded-2xl p-4 flex items-center gap-4 shadow-sm ${
                      sk.isFocus ? "ring-2 ring-grape" : ""
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-lg">{sk.title}</span>
                        {sk.isFocus && (
                          <span className="text-xs bg-grape text-white rounded-full px-2 py-0.5">
                            focus
                          </span>
                        )}
                        <span className="text-xs text-slate-400">ages {sk.ageBand}</span>
                      </div>
                      <div className="text-xs text-slate-400">{sk.framework}</div>
                    </div>

                    <div className="text-center w-20">
                      <div className="text-sm text-slate-400">Level</div>
                      <div className="font-bold">
                        {sk.status === "mastered" ? "★ Max" : `${sk.difficulty}/${sk.maxDifficulty}`}
                      </div>
                    </div>

                    <div className="text-center w-20">
                      <div className="text-sm text-slate-400">Accuracy</div>
                      <div className="font-bold">
                        {sk.accuracy === null ? "—" : `${Math.round(sk.accuracy * 100)}%`}
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap ${STATUS_STYLE[sk.status]}`}
                    >
                      {STATUS_LABEL[sk.status]}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </main>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-2xl p-5 text-center shadow-sm">
      <div className="text-3xl font-extrabold text-grape">{value}</div>
      <div className="text-slate-400">{label}</div>
    </div>
  );
}
