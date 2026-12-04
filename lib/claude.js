import Anthropic from "@anthropic-ai/sdk";

const client = () => new Anthropic(); // đọc ANTHROPIC_API_KEY từ biến môi trường

// Một lần hỏi Claude. messages theo định dạng Messages API.
export async function ask({ messages, system, effort = "low", maxTokens = 16000 }) {
  const r = await client().beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: maxTokens,
    ...(system ? { system } : {}),
    messages,
    output_config: { effort },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  if (r.stop_reason === "refusal") { const e = new Error("refused"); e.code = "refused"; throw e }
  return r.content.filter(b => b.type === "text").map(b => b.text).join("");
}

export function parseJson(text) {
  const t = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try { return JSON.parse(t) } catch {}
  const m = t.match(/[\[{][\s\S]*[\]}]/);
  if (m) return JSON.parse(m[0]);
  throw new Error("invalid_json");
}
