import Anthropic from "@anthropic-ai/sdk";
import { caller } from "../lib/sb.js";
import { ask, parseJson } from "../lib/claude.js";

export const config = { maxDuration: 60 };

// Trình duyệt gửi câu hỏi (kèm ảnh nếu có); máy chủ gọi Claude bằng khóa của công ty.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const me = await caller(req);
  if (!me) return res.status(401).json({ code: "session_expired", error: "Chưa đăng nhập" });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ code: "server_ai_off" });

  const { input, json, images = [], tier } = req.body || {};
  let messages = typeof input === "string" ? [{ role: "user", content: input }] : input;
  if (!Array.isArray(messages) || !messages.length || messages.length > 24 ||
      !messages.every(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.length < 200000) ||
      messages[messages.length - 1].role !== "user")
    return res.status(400).json({ code: "invalid_request" });
  messages = messages.map(m => ({ role: m.role, content: m.content }));
  if (Array.isArray(images) && images.length) {
    const last = messages[messages.length - 1];
    last.content = [
      ...images.slice(0, 4).map(i => ({ type: "image", source: { type: "base64", media_type: i.type === "image/png" ? "image/png" : "image/jpeg", data: String(i.data) } })),
      { type: "text", text: last.content },
    ];
  }
  const system = "Bạn là trợ lý kho và thu mua nội bộ của công ty. Luôn trả lời bằng tiếng Việt có dấu." +
    (json ? " Chỉ trả về một giá trị JSON hợp lệ, không thêm chữ nào khác." : "");
  try {
    const text = await ask({ messages, system, effort: images.length || tier === "default" ? "medium" : "low" });
    if (!json) return res.json({ text });
    try { return res.json({ data: parseJson(text) }) } catch { return res.status(422).json({ code: "invalid_json" }) }
  } catch (e) {
    if (e.code === "refused") return res.status(422).json({ code: "refused" });
    if (e instanceof Anthropic.RateLimitError) return res.status(429).json({ code: "rate_limited" });
    if (e instanceof Anthropic.BadRequestError && /image/i.test(e.message)) return res.status(400).json({ code: "image_rejected" });
    if (e instanceof Anthropic.BadRequestError && /too long|too large/i.test(e.message)) return res.status(400).json({ code: "prompt_too_large" });
    console.error(e);
    return res.status(502).json({ code: "upstream_error" });
  }
}
