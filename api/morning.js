import { admin } from "../lib/sb.js";
import { buildReport } from "../lib/morning.js";
import { ask } from "../lib/claude.js";

export const config = { maxDuration: 60 };

// Vercel Cron gọi lúc 07:30 giờ Việt Nam (00:30 UTC) mỗi ngày.
export default async function handler(req, res) {
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).end();
  const a = admin();
  const r = await buildReport(a);
  const { data: st } = await a.from("cai_dat").select("gia_tri").eq("khoa", "bao_cao_sang").maybeSingle();
  if (r.empty && st?.gia_tri?.bo_qua_neu_trong !== false) return res.json({ sent: 0, reason: "Không có việc cần làm" });

  let summary = "";
  if (process.env.ANTHROPIC_API_KEY && r.list.length) {
    try { summary = await ask({ messages: [{ role: "user", content: `Viết 2-3 câu tóm tắt cho giám đốc về báo cáo đề nghị mua hàng sáng nay: cần mua gì, khẩn gì, tổng tiền, điều cần chú ý nhất. Văn bản thường, không markdown.\n\n${r.text}` }] }) } catch (e) { console.error(e) }
  }
  const body = (summary ? summary.trim() + "\n\n" : "") + r.text + `\nMở app để lập đơn: ${process.env.APP_URL || ""}`;
  const { data: to } = await a.from("nguoi_dung").select("email").eq("nhan_bao_cao_sang", true).not("email", "is", null);
  const emails = (to || []).map(u => u.email);
  if (!emails.length) return res.json({ sent: 0, reason: "Chưa chọn người nhận" });
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) return res.json({ sent: 0, reason: "Chưa cấu hình gửi email", preview: body });
  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: emails, subject: r.text.split("\n")[0], text: body }),
  });
  if (!resp.ok) { console.error(await resp.text()); return res.status(502).json({ sent: 0, reason: "Gửi email lỗi" }) }
  res.json({ sent: emails.length });
}
