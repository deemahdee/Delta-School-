import { Skill } from "@/lib/curriculum";

// A tappable answer option. The UI renders `shape` if present, else `emoji`
// large, else `text` large.
export interface Option {
  id: string;
  text?: string;
  emoji?: string;
  shape?: string; // "circle" | "square" | "triangle" | "star" | "heart"
  emojis?: string[]; // a cluster (used by compare)
}

export type Display =
  | { kind: "none" }
  | { kind: "items"; emojis: string[] }
  | { kind: "pattern"; sequence: string[] } // last element is "?"
  | { kind: "add"; left: string[]; right: string[] }
  | { kind: "hint"; emoji: string; label: string };

export interface Question {
  skillId: string;
  difficulty: number;
  prompt: string; // shown on screen
  speak: string; // narrated aloud (may differ from prompt)
  display: Display;
  options: Option[];
  correctId: string;
  // A short, kid-friendly note the tutor can use if the child is stuck.
  hintSeed: string;
}

// ---- small RNG helpers ----------------------------------------------------

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function sample<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function repeat(emoji: string, n: number): string[] {
  return Array.from({ length: n }, () => emoji);
}

function level(skill: Skill, difficulty: number): Record<string, unknown> {
  const idx = Math.min(Math.max(difficulty, 1), skill.levels.length) - 1;
  return skill.levels[idx] ?? {};
}

function withIds(
  options: Omit<Option, "id">[],
  correctIndex: number
): { options: Option[]; correctId: string } {
  const withId = options.map((o, i) => ({ ...o, id: `opt${i}` }));
  const correctId = `opt${correctIndex}`;
  const shuffled = shuffle(withId);
  return { options: shuffled, correctId };
}

// ---- per-activity generators ----------------------------------------------

const SHAPE_NAMES: Record<string, string> = {
  circle: "circle",
  square: "square",
  triangle: "triangle",
  star: "star",
  heart: "heart",
};

function genCount(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { range: [number, number]; optionCount: number };
  const [min, max] = cfg.range;
  const item = sample((skill.items as string[]) ?? ["🍎"]);
  const n = randInt(min, max);

  // distractors near n, within 1..max+1
  const choices = new Set<number>([n]);
  while (choices.size < cfg.optionCount) {
    const d = n + randInt(-2, 2);
    if (d >= 1 && d <= max + 1) choices.add(d);
  }
  const nums = [...choices];
  const correctIndex = nums.indexOf(n);
  const { options, correctId } = withIds(
    nums.map((v) => ({ text: String(v) })),
    correctIndex
  );
  return {
    skillId: skill.id,
    difficulty,
    prompt: `How many ${item} do you see?`,
    speak: `How many do you see? Count them out loud!`,
    display: { kind: "items", emojis: repeat(item, n) },
    options,
    correctId,
    hintSeed: `Count each ${item} one at a time. There are ${n}.`,
  };
}

function genShape(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { shapes: string[]; optionCount: number };
  const pool = cfg.shapes;
  const target = sample(pool);
  const others = shuffle(pool.filter((s) => s !== target)).slice(0, cfg.optionCount - 1);
  const all = [target, ...others];
  const correctIndex = 0;
  const { options, correctId } = withIds(
    all.map((s) => ({ shape: s })),
    correctIndex
  );
  return {
    skillId: skill.id,
    difficulty,
    prompt: `Find the ${SHAPE_NAMES[target] ?? target}!`,
    speak: `Can you find the ${SHAPE_NAMES[target] ?? target}?`,
    display: { kind: "none" },
    options,
    correctId,
    hintSeed: `A ${target} looks like this. Find the one with that shape.`,
  };
}

function genPattern(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { kind: string; optionCount: number };
  const units = shuffle(skill.units as string[]);
  let base: string[];
  if (cfg.kind === "ABB") base = [units[0], units[1], units[1]];
  else if (cfg.kind === "ABC") base = [units[0], units[1], units[2]];
  else base = [units[0], units[1]]; // AB

  const tiled: string[] = [];
  while (tiled.length < 6) tiled.push(...base);
  const shown = tiled.slice(0, 4);
  const answer = tiled[4];
  const sequence = [...shown, "?"];

  const distinct = Array.from(new Set(base));
  const choiceSet = new Set<string>(distinct);
  let gi = 0;
  while (choiceSet.size < cfg.optionCount && gi < units.length) {
    choiceSet.add(units[gi++]);
  }
  const choices = [...choiceSet];
  const correctIndex = choices.indexOf(answer);
  const { options, correctId } = withIds(
    choices.map((e) => ({ emoji: e })),
    correctIndex
  );
  return {
    skillId: skill.id,
    difficulty,
    prompt: "What comes next?",
    speak: "Look at the pattern. What comes next?",
    display: { kind: "pattern", sequence },
    options,
    correctId,
    hintSeed: `Say the pattern out loud and the next one is ${answer}.`,
  };
}

function genCompare(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { range: [number, number]; ask: string };
  const [min, max] = cfg.range;
  const item = sample((skill.items as string[]) ?? ["🍓"]);
  let a = randInt(min, max);
  let b = randInt(min, max);
  while (a === b) b = randInt(min, max);
  const ask = cfg.ask === "either" ? sample(["more", "less"]) : cfg.ask;
  const wantMore = ask === "more";
  const winner = wantMore ? (a > b ? 0 : 1) : a < b ? 0 : 1;
  const groups = [repeat(item, a), repeat(item, b)];
  const { options, correctId } = withIds(
    groups.map((g) => ({ emojis: g })),
    winner
  );
  return {
    skillId: skill.id,
    difficulty,
    prompt: `Tap the group with ${ask.toUpperCase()}.`,
    speak: `Which group has ${ask}?`,
    display: { kind: "none" },
    options,
    correctId,
    hintSeed: `Count each group. ${wantMore ? "More means the bigger number." : "Less means the smaller number."}`,
  };
}

function genAdd(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { sumMax: number; optionCount: number };
  const item = sample((skill.items as string[]) ?? ["🍎"]);
  const a = randInt(1, Math.max(1, cfg.sumMax - 1));
  const b = randInt(1, cfg.sumMax - a);
  const sum = a + b;
  const choices = new Set<number>([sum]);
  while (choices.size < cfg.optionCount) {
    const d = sum + randInt(-2, 2);
    if (d >= 1 && d <= cfg.sumMax + 1) choices.add(d);
  }
  const nums = [...choices];
  const correctIndex = nums.indexOf(sum);
  const { options, correctId } = withIds(
    nums.map((v) => ({ text: String(v) })),
    correctIndex
  );
  return {
    skillId: skill.id,
    difficulty,
    prompt: "How many altogether?",
    speak: `${a} and ${b} more. How many altogether?`,
    display: { kind: "add", left: repeat(item, a), right: repeat(item, b) },
    options,
    correctId,
    hintSeed: `Count all of them together: ${a} plus ${b} makes ${sum}.`,
  };
}

function genLetterFind(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { pool: string; optionCount: number };
  const pool = cfg.pool.split("");
  const target = sample(pool);
  const others = shuffle(pool.filter((l) => l !== target)).slice(0, cfg.optionCount - 1);
  const all = [target, ...others];
  const { options, correctId } = withIds(
    all.map((l) => ({ text: l })),
    0
  );
  const spoken = target.toUpperCase();
  return {
    skillId: skill.id,
    difficulty,
    prompt: `Find the letter ${target}`,
    speak: `Find the letter ${spoken}.`,
    display: { kind: "none" },
    options,
    correctId,
    hintSeed: `Look for the letter ${spoken}.`,
  };
}

function genLetterSound(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { optionCount: number };
  const pairs = skill.pairs as { letter: string; sound: string; word: string; emoji: string }[];
  const target = sample(pairs);
  const others = shuffle(pairs.filter((p) => p.letter !== target.letter)).slice(
    0,
    cfg.optionCount - 1
  );
  const all = [target, ...others];
  const { options, correctId } = withIds(
    all.map((p) => ({ text: p.letter })),
    0
  );
  return {
    skillId: skill.id,
    difficulty,
    prompt: `Which letter says “${target.sound}”?`,
    speak: `Which letter makes the sound ${target.sound}? Like in ${target.word}.`,
    display: { kind: "hint", emoji: target.emoji, label: target.word },
    options,
    correctId,
    hintSeed: `${target.word} starts with the ${target.sound} sound — that's the letter ${target.letter}.`,
  };
}

function genSightWord(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { optionCount: number };
  const words = skill.words as string[];
  const target = sample(words);
  const others = shuffle(words.filter((w) => w !== target)).slice(0, cfg.optionCount - 1);
  const all = [target, ...others];
  const { options, correctId } = withIds(
    all.map((w) => ({ text: w })),
    0
  );
  return {
    skillId: skill.id,
    difficulty,
    prompt: `Find the word “${target}”`,
    speak: `Find the word ${target}.`,
    display: { kind: "none" },
    options,
    correctId,
    hintSeed: `The word is ${target}. Sound out the letters.`,
  };
}

function genRhyme(skill: Skill, difficulty: number): Question {
  const cfg = level(skill, difficulty) as { optionCount: number };
  const groups = skill.groups as { rhyme: string; words: [string, string][] }[];
  const group = sample(groups);
  const [cue, ...rest] = shuffle(group.words);
  const answer = sample(rest); // a word in the same rhyme group, not the cue
  const otherGroups = groups.filter((g) => g.rhyme !== group.rhyme);
  const distractors = shuffle(otherGroups.flatMap((g) => g.words)).slice(
    0,
    cfg.optionCount - 1
  );
  const all = [answer, ...distractors];
  const { options, correctId } = withIds(
    all.map(([w, e]) => ({ text: w, emoji: e })),
    0
  );
  return {
    skillId: skill.id,
    difficulty,
    prompt: `Which word rhymes with “${cue[0]}”?`,
    speak: `Which word rhymes with ${cue[0]}?`,
    display: { kind: "hint", emoji: cue[1], label: cue[0] },
    options,
    correctId,
    hintSeed: `${cue[0]} and ${answer[0]} both end with the “${group.rhyme}” sound.`,
  };
}

const GENERATORS: Record<string, (skill: Skill, d: number) => Question> = {
  count: genCount,
  "shape-match": genShape,
  pattern: genPattern,
  compare: genCompare,
  add: genAdd,
  "letter-find": genLetterFind,
  "letter-sound": genLetterSound,
  "sight-word": genSightWord,
  rhyme: genRhyme,
};

export function generateQuestion(skill: Skill, difficulty: number): Question {
  const gen = GENERATORS[skill.activityType];
  if (!gen) {
    throw new Error(`No generator for activity type "${skill.activityType}"`);
  }
  return gen(skill, difficulty);
}
