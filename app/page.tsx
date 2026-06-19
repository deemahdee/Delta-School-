"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

interface Profile {
  id: string;
  name: string;
  ageMonths: number;
  avatar: string;
}

const AVATARS = ["🐣", "🦊", "🐯", "🐸", "🦄", "🐙", "🐝", "🐢", "🦁", "🐼"];

function years(ageMonths: number) {
  return Math.round(ageMonths / 12);
}

export default function Home() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Profile | "new" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/profiles");
      const data = await res.json();
      setProfiles(data.profiles ?? []);
    } catch {
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <main className="min-h-screen px-6 py-10 flex flex-col items-center">
      <h1 className="text-5xl sm:text-6xl font-extrabold text-grape mb-2 animate-floaty">
        Little Learners
      </h1>
      <p className="text-xl text-slate-500 mb-10">Who is learning today?</p>

      {loading ? (
        <p className="text-2xl text-slate-400">Loading…</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 w-full max-w-3xl">
          {profiles.map((p) => (
            <div key={p.id} className="relative">
              <button
                onClick={() => router.push(`/learn/${p.id}`)}
                className="tap-card bg-white w-full aspect-square flex flex-col items-center justify-center hover:scale-[1.03]"
              >
                <span className="text-7xl mb-3">{p.avatar}</span>
                <span className="text-2xl font-bold">{p.name}</span>
                <span className="text-lg text-slate-400">{years(p.ageMonths)} years old</span>
              </button>
              <button
                aria-label="Edit"
                onClick={() => setEditing(p)}
                className="absolute top-3 right-3 bg-slate-100 hover:bg-slate-200 rounded-full w-10 h-10 text-xl"
              >
                ✏️
              </button>
            </div>
          ))}

          <button
            onClick={() => setEditing("new")}
            className="tap-card bg-white/60 border-4 border-dashed border-grape/40 w-full aspect-square flex flex-col items-center justify-center text-grape hover:bg-white"
          >
            <span className="text-7xl mb-2">＋</span>
            <span className="text-xl font-bold">Add a child</span>
          </button>
        </div>
      )}

      <button
        onClick={() => router.push("/parent")}
        className="mt-12 text-lg text-slate-400 underline underline-offset-4"
      >
        👩‍👧 Parent dashboard
      </button>

      {editing && (
        <ProfileForm
          profile={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </main>
  );
}

function ProfileForm({
  profile,
  onClose,
  onSaved,
}: {
  profile: Profile | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(profile?.name ?? "");
  const [age, setAge] = useState(profile ? years(profile.ageMonths) : 4);
  const [avatar, setAvatar] = useState(profile?.avatar ?? AVATARS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!name.trim()) {
      setError("Please enter a name.");
      return;
    }
    setSaving(true);
    setError("");
    const payload = { name: name.trim(), ageMonths: age * 12, avatar };
    try {
      const res = profile
        ? await fetch(`/api/profiles/${profile.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/profiles", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? "Could not save. Check the database connection.");
        setSaving(false);
        return;
      }
      onSaved();
    } catch {
      setError("Could not save. Check the database connection.");
      setSaving(false);
    }
  }

  async function remove() {
    if (!profile) return;
    if (!confirm(`Remove ${profile.name}? This deletes their progress.`)) return;
    setSaving(true);
    await fetch(`/api/profiles/${profile.id}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[2rem] p-8 w-full max-w-md shadow-2xl">
        <h2 className="text-3xl font-extrabold mb-6 text-grape">
          {profile ? "Edit child" : "Add a child"}
        </h2>

        <label className="block text-lg font-bold mb-1">Name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full text-2xl border-2 border-slate-200 rounded-2xl px-4 py-3 mb-5"
          placeholder="Name"
          autoFocus
        />

        <label className="block text-lg font-bold mb-1">Age: {age} years</label>
        <div className="flex gap-2 flex-wrap mb-5">
          {[2, 3, 4, 5, 6, 7].map((y) => (
            <button
              key={y}
              onClick={() => setAge(y)}
              className={`w-12 h-12 rounded-full text-xl font-bold ${
                age === y ? "bg-grape text-white" : "bg-slate-100"
              }`}
            >
              {y}
            </button>
          ))}
        </div>

        <label className="block text-lg font-bold mb-1">Pick a buddy</label>
        <div className="flex gap-2 flex-wrap mb-6">
          {AVATARS.map((a) => (
            <button
              key={a}
              onClick={() => setAvatar(a)}
              className={`w-12 h-12 rounded-full text-2xl ${
                avatar === a ? "bg-sunshine scale-110" : "bg-slate-100"
              }`}
            >
              {a}
            </button>
          ))}
        </div>

        {error && <p className="text-berry font-bold mb-4">{error}</p>}

        <div className="flex gap-3">
          <button
            onClick={save}
            disabled={saving}
            className="big-btn bg-grass text-white flex-1 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <button onClick={onClose} className="big-btn bg-slate-100 text-slate-600">
            Cancel
          </button>
        </div>

        {profile && (
          <button onClick={remove} className="mt-4 text-berry font-bold w-full">
            Remove child
          </button>
        )}
      </div>
    </div>
  );
}
