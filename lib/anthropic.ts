import Anthropic from "@anthropic-ai/sdk";

// Reuse the client across invocations. The key is read from the server-side
// ANTHROPIC_API_KEY env var and is NEVER sent to the browser.
let client: Anthropic | null = null;
function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) client = new Anthropic();
  return client;
}

const MODEL = "claude-opus-4-8";

export type TutorKind = "hint" | "explain" | "intro";

export interface TutorContext {
  kind: TutorKind;
  childName: string;
  ageMonths: number;
  subjectTitle: string;
  skillTitle: string;
  questionPrompt: string;
  hintSeed: string; // factual seed the model can lean on; also the fallback text
  recentAccuracy: number; // 0..1 on the current skill
  attemptsOnSkill: number;
  lastWrong?: string; // the label the child last tapped incorrectly
}

function ageDescriptor(months: number): string {
  const years = Math.floor(months / 12);
  return `${years}-year-old`;
}

function systemPrompt(ctx: TutorContext): string {
  return [
    `You are a warm, patient, playful tutor for a ${ageDescriptor(ctx.ageMonths)} child named ${ctx.childName}.`,
    `You are helping with an early-learning activity: "${ctx.skillTitle}" (${ctx.subjectTitle}).`,
    "Rules:",
    "- Use VERY simple words a young child knows. Short sentences.",
    "- Be encouraging and gentle. Never say the child is wrong in a harsh way.",
    "- Give a SCAFFOLDED HINT that guides them to think — do NOT just say the answer.",
    "- Keep it to ONE or TWO short sentences. This will be read aloud by a computer voice.",
    "- No markdown, no emojis-as-words, no lists. Just kind, spoken-style text.",
  ].join("\n");
}

function userPrompt(ctx: TutorContext): string {
  const acc = Math.round(ctx.recentAccuracy * 100);
  const lines = [
    `The activity asks: "${ctx.questionPrompt}".`,
    `Helpful fact for you (do not reveal the answer directly): ${ctx.hintSeed}`,
    `The child has answered about ${acc}% correctly recently on this skill.`,
  ];
  if (ctx.lastWrong) lines.push(`They just tapped "${ctx.lastWrong}", which was not right.`);
  if (ctx.kind === "hint") lines.push("Give one gentle hint to nudge them toward the answer.");
  if (ctx.kind === "explain")
    lines.push("Re-explain this idea in a fresh, simple way, like teaching it for the first time.");
  if (ctx.kind === "intro") lines.push("Say one short, excited sentence to introduce this activity.");
  return lines.join("\n");
}

/**
 * Streams a leveled tutor response as plain UTF-8 text chunks. Returns null if
 * no API key is configured so the caller can fall back to static content.
 */
export async function tutorStream(ctx: TutorContext): Promise<ReadableStream<Uint8Array> | null> {
  const anthropic = getClient();
  if (!anthropic) return null;

  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const stream = anthropic.messages.stream({
          model: MODEL,
          max_tokens: 160,
          system: systemPrompt(ctx),
          messages: [{ role: "user", content: userPrompt(ctx) }],
        });
        stream.on("text", (delta) => controller.enqueue(encoder.encode(delta)));
        await stream.finalMessage();
        controller.close();
      } catch (err) {
        // Don't break the child's session — emit the static seed instead.
        controller.enqueue(encoder.encode(ctx.hintSeed));
        controller.close();
      }
    },
  });
}
