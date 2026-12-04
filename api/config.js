import { admin } from "../lib/sb.js";

// Thông tin công khai cho trình duyệt: địa chỉ Supabase + khóa anon (khóa này được phép công khai, RLS bảo vệ dữ liệu)
export default async function handler(req, res) {
  const { count } = await admin().from("nguoi_dung").select("id", { count: "exact", head: true });
  res.setHeader("Cache-Control", "no-store");
  res.json({ url: process.env.SUPABASE_URL, anon: process.env.SUPABASE_ANON_KEY, needsSetup: !count });
}
