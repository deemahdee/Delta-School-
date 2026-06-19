"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSpeech } from "@/hooks/useSpeech";

// ---- types mirroring the /api/session payload -----------------------------
interface Option {
  id: string;
  text?: string;
  emoji?: string;
  shape?: string;
  emojis?: string[];
}
type Display =
  | { kind: "none" }
  | { kind: "items"; emojis: string[] }
  | { kind: "pattern"; sequence: string[] }
  | { kind: "add"; left: string[]; right: string[] }
  | { kind: "hint"; emoji: string; label: string };
interface Question {
  skillId: string;
  difficulty: number;
  prompt: string;
  speak: string;
  display: Display;
  options: Option[];
  correctId: string;
  hintSeed: string;
}
interface SessionPayload {
  done: boolean;
  subject: { id: string; title: string; emoji: string; color: string };
  skill?: { id: string; title: string; framework: string };
  difficulty?: number;
  question?: Question;
}

const SHAPE_EMOJI: Record<string, string> = {
  circle: "🔵",
  square: "🟦",
  triangle: "🔺",
  star: "⭐",
  heart: "❤️",
};
const PRAISE = ["Yay! 🎉", "You did it! 🌟", "Great job! 👏", "Wow! 💫", "Super! 🚀", "Hooray! 🎈"];
const SESSION_LEN = 6;

export default function Session() {
  const params = useParams<{ profileId: string; subject: string }>();
  const router = useRouter();
  const { speak, stop } = useSpeech();

  const [child, setChild] = useState<{ name: string; ageMonths: number } | null>(null);
  const [data, setData] = useState<SessionPayload | null>(null);
  const [phase, setPhase] = useState<"loading" | "playing" | "answered" | "done">("loading");
  const [picked, setPicked] = useState<string | null>(null);
  const [wasCorrect, setWasCorrect] = useState(false);
  const [answered, setAnswered] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [highlights, setHighlights] = useState<string[]>([]);
  const [hint, setHint] = useState("");
  const [hintLoading, setHintLoading] = useState(false);
  const shownAt = useRef<number>(Date.now());
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // load child info once
  useEffect(() => {
    fetch(`/api/profiles/${params.profileId}`)
      .then((r) => r.json())
      .then((d) => d.profile && setChild({ name: d.profile.name, ageMonths: d.profile.ageMonths }))
      .catch(() => {});
  }, [params.profileId]);

  const loadNext = useCallback(async () => {
    setPhase("loading");
    setPicked(null);
    setHint("");
    try {
      const res = await fetch(
        `/api/session?profileId=${params.profileId}&subject=${params.subject}`
      );
      const payload: SessionPayload = await res.json();
      setData(payload);
      if (payload.done || !payload.question) {
        setPhase("done");
        speak("Wow! You finished everything here. You are amazing!");
        return;
      }
      shownAt.current = Date.now();
      setPhase("playing");
      speak(payload.question.speak);
    } catch {
      setPhase("done");
    }
  }, [params.profileId, params.subject, speak]);

  useEffect(() => {
    loadNext();
    return () => {
      stop();
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchHint(lastWrong?: string) {
    if (!data?.question || !data.skill) return;
    setHintLoading(true);
    setHint("");
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: lastWrong ? "hint" : "hint",
          childName: child?.name ?? "friend",
          ageMonths: child?.ageMonths ?? 48,
          subjectTitle: data.subject.title,
          skillTitle: data.skill.title,
          questionPrompt: data.question.prompt,
          hintSeed: data.question.hintSeed,
          recentAccuracy: answered ? correctCount / answered : 0,
          attemptsOnSkill: answered,
          lastWrong,
        }),
      });
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      if (reader) {
        // stream the hint into the bubble as it arrives
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          setHint(acc);
        }
      } else {
        acc = await res.text();
        setHint(acc);
      }
      if (acc.trim()) speak(acc.trim());
    } catch {
      const seed = data.question.hintSeed;
      setHint(seed);
      speak(seed);
    } finally {
      setHintLoading(false);
    }
  }

  async function pick(opt: Option) {
    if (phase !== "playing" || !data?.question) return;
    const correct = opt.id === data.question.correctId;
    setPicked(opt.id);
    setWasCorrect(correct);
    setPhase("answered");

    const timeMs = Date.now() - shownAt.current;
    let result: any = {};
    try {
      const res = await fetch("/api/attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: params.profileId,
          skillId: data.question.skillId,
          difficulty: data.difficulty ?? 1,
          correct,
          timeMs,
        }),
      });
      result = await res.json();
    } catch {
      /* keep going even if the save failed */
    }

    const nextAnswered = answered + 1;
    setAnswered(nextAnswered);

    if (correct) {
      setCorrectCount((c) => c + 1);
      speak(PRAISE[Math.floor(Math.random() * PRAISE.length)]);
      if (result.mastered && data.skill) {
        setHighlights((h) => [...h, `Mastered ${data.skill!.title}! ⭐`]);
        speak("You earned a star!");
      } else if (result.leveledUp && data.skill) {
        setHighlights((h) => [...h, `Leveled up ${data.skill!.title}! ⬆️`]);
      }
    } else {
      const label = optionSpoken(opt);
      speak("Good try! Let's look again.");
      fetchHint(label);
    }

    // advance after a beat (or via the Next button)
    advanceTimer.current = setTimeout(() => {
      if (nextAnswered >= SESSION_LEN) {
        setPhase("done");
        speak("All done! Great learning today!");
      } else {
        loadNext();
      }
    }, correct ? 1600 : 4200);
  }

  function next() {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (answered >= SESSION_LEN) {
      setPhase("done");
    } else {
      loadNext();
    }
  }

  // ---- render --------------------------------------------------------------
  if (phase === "loading" && !data) {
    return <Center>Loading…</Center>;
  }

  if (phase === "done") {
    return (
      <DoneScreen
        subjectColor={data?.subject.color ?? "#9b6bff"}
        correctCount={correctCount}
        total={answered}
        highlights={highlights}
        onAgain={() => {
          setAnswered(0);
          setCorrectCount(0);
          setHighlights([]);
          loadNext();
        }}
        onHome={() => router.push(`/learn/${params.profileId}`)}
      />
    );
  }

  const q = data?.question;
  if (!q) return <Center>Loading…</Center>;

  return (
    <main className="min-h-screen flex flex-col" style={{ background: tint(data!.subject.color) }}>
      {/* top bar */}
      <div className="flex items-center justify-between p-4">
        <button
          onClick={() => router.push(`/learn/${params.profileId}`)}
          className="bg-white/70 rounded-full w-12 h-12 text-2xl shadow"
          aria-label="Back"
        >
          ←
        </button>
        <div className="flex gap-2">
          {Array.from({ length: SESSION_LEN }).map((_, i) => (
            <span
              key={i}
              className={`w-4 h-4 rounded-full ${i < answered ? "bg-grass" : "bg-white/60"}`}
            />
          ))}
        </div>
        <button
          onClick={() => {
            speak(q.speak);
          }}
          className="bg-white/70 rounded-full w-12 h-12 text-2xl shadow"
          aria-label="Hear again"
        >
          🔊
        </button>
      </div>

      {/* prompt */}
      <div className="px-6 text-center">
        <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-700">{q.prompt}</h2>
      </div>

      {/* stimulus */}
      <div className="flex-1 flex items-center justify-center px-6 py-4">
        <Stimulus display={q.display} />
      </div>

      {/* options */}
      <div className="px-6 pb-6">
        <div className={`grid gap-4 ${q.options.length <= 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}>
          {q.options.map((opt) => (
            <OptionButton
              key={opt.id}
              option={opt}
              state={
                phase === "answered"
                  ? opt.id === q.correctId
                    ? "correct"
                    : opt.id === picked
                    ? "wrong"
                    : "dim"
                  : "idle"
              }
              onClick={() => pick(opt)}
            />
          ))}
        </div>

        {/* hint / help row */}
        <div className="mt-4 min-h-[3.5rem] flex items-center justify-center">
          {phase === "playing" && (
            <button
              onClick={() => fetchHint()}
              className="bg-white/80 rounded-full px-6 py-3 text-xl font-bold text-grape shadow"
            >
              🤔 Help me
            </button>
          )}
          {(hintLoading || hint) && (
            <div className="bg-white rounded-3xl px-5 py-3 text-xl text-slate-700 shadow max-w-xl">
              {hint || "Thinking…"}
            </div>
          )}
          {phase === "answered" && (
            <button onClick={next} className="big-btn bg-grass text-white ml-3">
              {answered >= SESSION_LEN ? "Finish 🎉" : "Next →"}
            </button>
          )}
        </div>
      </div>

      {/* feedback flash */}
      {phase === "answered" && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className={`text-[8rem] ${wasCorrect ? "animate-pop" : "animate-wiggle"}`}>
            {wasCorrect ? "✅" : "💪"}
          </div>
        </div>
      )}
    </main>
  );
}

// ---- subcomponents ---------------------------------------------------------

function optionSpoken(o: Option): string {
  if (o.text) return o.text;
  if (o.shape) return o.shape;
  if (o.emoji) return o.emoji;
  return "that one";
}

function OptionButton({
  option,
  state,
  onClick,
}: {
  option: Option;
  state: "idle" | "correct" | "wrong" | "dim";
  onClick: () => void;
}) {
  const ring =
    state === "correct"
      ? "ring-8 ring-grass"
      : state === "wrong"
      ? "ring-8 ring-berry opacity-90"
      : state === "dim"
      ? "opacity-40"
      : "";
  return (
    <button
      onClick={onClick}
      disabled={state !== "idle"}
      className={`tap-card bg-white aspect-square flex items-center justify-center p-2 ${ring}`}
    >
      <OptionFace option={option} />
    </button>
  );
}

function OptionFace({ option }: { option: Option }) {
  if (option.shape) return <span className="text-7xl sm:text-8xl">{SHAPE_EMOJI[option.shape] ?? "⬜"}</span>;
  if (option.emojis)
    return (
      <span className="flex flex-wrap gap-1 justify-center text-3xl sm:text-4xl leading-none">
        {option.emojis.map((e, i) => (
          <span key={i}>{e}</span>
        ))}
      </span>
    );
  if (option.emoji && option.text)
    return (
      <span className="flex flex-col items-center">
        <span className="text-5xl">{option.emoji}</span>
        <span className="text-2xl font-extrabold">{option.text}</span>
      </span>
    );
  if (option.emoji) return <span className="text-7xl sm:text-8xl">{option.emoji}</span>;
  return <span className="text-6xl sm:text-7xl font-extrabold text-slate-700">{option.text}</span>;
}

function Stimulus({ display }: { display: Display }) {
  if (display.kind === "items") {
    return (
      <div className="bg-white/70 rounded-[2rem] p-6 max-w-2xl">
        <div className="flex flex-wrap gap-3 justify-center text-5xl sm:text-6xl">
          {display.emojis.map((e, i) => (
            <span key={i}>{e}</span>
          ))}
        </div>
      </div>
    );
  }
  if (display.kind === "pattern") {
    return (
      <div className="bg-white/70 rounded-[2rem] p-6 flex gap-3 items-center text-5xl sm:text-6xl">
        {display.sequence.map((e, i) =>
          e === "?" ? (
            <span key={i} className="w-16 h-16 rounded-2xl border-4 border-dashed border-grape/50 flex items-center justify-center text-grape">
              ?
            </span>
          ) : (
            <span key={i}>{e}</span>
          )
        )}
      </div>
    );
  }
  if (display.kind === "add") {
    return (
      <div className="bg-white/70 rounded-[2rem] p-6 flex gap-4 items-center text-4xl sm:text-5xl">
        <span className="flex flex-wrap gap-1 max-w-[40%] justify-center">
          {display.left.map((e, i) => (
            <span key={i}>{e}</span>
          ))}
        </span>
        <span className="text-grape font-extrabold">➕</span>
        <span className="flex flex-wrap gap-1 max-w-[40%] justify-center">
          {display.right.map((e, i) => (
            <span key={i}>{e}</span>
          ))}
        </span>
      </div>
    );
  }
  if (display.kind === "hint") {
    return (
      <div className="bg-white/70 rounded-[2rem] p-8 flex flex-col items-center">
        <span className="text-8xl">{display.emoji}</span>
        <span className="text-3xl font-extrabold text-slate-600 mt-2">{display.label}</span>
      </div>
    );
  }
  return null;
}

function DoneScreen({
  subjectColor,
  correctCount,
  total,
  highlights,
  onAgain,
  onHome,
}: {
  subjectColor: string;
  correctCount: number;
  total: number;
  highlights: string[];
  onAgain: () => void;
  onHome: () => void;
}) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 text-center" style={{ background: tint(subjectColor) }}>
      <div className="text-8xl animate-floaty mb-4">🎉</div>
      <h1 className="text-4xl font-extrabold text-slate-700 mb-2">All done!</h1>
      <p className="text-2xl text-slate-500 mb-6">
        You got {correctCount} of {total} right!
      </p>
      <div className="text-5xl mb-6">{"⭐".repeat(Math.max(1, correctCount))}</div>
      {highlights.length > 0 && (
        <div className="bg-white/80 rounded-3xl p-5 mb-6 max-w-sm">
          {highlights.map((h, i) => (
            <p key={i} className="text-xl font-bold text-grape">
              {h}
            </p>
          ))}
        </div>
      )}
      <div className="flex gap-4">
        <button onClick={onAgain} className="big-btn bg-grass text-white">
          Keep going! ▶
        </button>
        <button onClick={onHome} className="big-btn bg-white text-slate-600">
          Home 🏠
        </button>
      </div>
    </main>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <main className="min-h-screen flex items-center justify-center text-2xl text-slate-400">{children}</main>;
}

function tint(hex: string): string {
  return `linear-gradient(160deg, ${hex}22 0%, ${hex}11 100%)`;
}
