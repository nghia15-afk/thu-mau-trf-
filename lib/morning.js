// Lập báo cáo đề nghị mua hàng buổi sáng từ cơ sở dữ liệu (dùng chung cho cron và nút "Gửi thử")
const money = n => n >= 1e6 ? (n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " tr" : Math.round(n).toLocaleString("vi-VN") + " đ";
const fmt = n => Math.round(n).toLocaleString("vi-VN");
const fD = iso => String(iso).slice(0, 10).split("-").reverse().join("/");
const DOW = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

export async function buildReport(a) {
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const [dx, hh, ncc, cn, kho, dm] = await Promise.all([
    a.from("de_xuat_mua").select("*").gt("sl_de_xuat", 0),
    a.from("hang_hoa").select("id,ma,ten,dvt,ncc_chinh_id,gia_mua"),
    a.from("nha_cung_cap").select("id,ten"),
    a.from("cong_no_con").select("*").gt("con_no", 0),
    a.from("kho").select("id,ten"),
    a.from("dinh_muc").select("*"),
  ]);
  for (const r of [dx, hh, ncc, cn, kho, dm]) if (r.error) throw new Error(r.error.message);
  const H = new Map(hh.data.map(h => [h.id, h])), N = new Map(ncc.data.map(s => [s.id, s.ten])), K = new Map(kho.data.map(k => [k.id, k.ten]));
  const list = dx.data.map(r => { const h = H.get(r.hang_id) || {}; const sup = N.get(r.ncc_re_nhat ?? h.ncc_chinh_id) || "Chưa chọn NCC"; const price = +(r.gia_re_nhat ?? h.gia_mua ?? 0);
    return { kho: K.get(r.kho_id), ma: h.ma, ten: h.ten, dvt: h.dvt, ton: +r.ton, min: +r.ton_min, qty: +r.sl_de_xuat, sup, price, khan: r.khan } })
    .sort((x, y) => y.khan - x.khan);
  const total = list.reduce((s, r) => s + r.qty * r.price, 0), nUrg = list.filter(r => r.khan).length;
  const overdue = cn.data.filter(d => d.han < today);
  const d = new Date(today + "T00:00:00Z");
  let text = `ĐỀ NGHỊ MUA HÀNG - ${DOW[d.getUTCDay()]} ${fD(today)}\nCần mua ${list.length} mặt hàng (${nUrg} khẩn), ước tính ${money(total)}\n`;
  const groups = {}; list.forEach(r => (groups[r.sup] = groups[r.sup] || []).push(r));
  for (const [s, rs] of Object.entries(groups)) text += `\n[${s}]\n` + rs.map(r => `- ${r.ten}: ${fmt(r.qty)} ${r.dvt} x ${fmt(r.price)} = ${money(r.qty * r.price)}${r.khan ? " (KHẨN)" : ""} · tồn ${fmt(r.ton)}/${fmt(r.min)}`).join("\n") + "\n";
  if (overdue.length) text += `\nNợ quá hạn:\n` + overdue.map(o => `- ${N.get(o.ncc_id)}: ${money(+o.con_no)} (${o.chung_tu || ""}, hạn ${fD(o.han)})`).join("\n") + "\n";
  return { text, list, total, nUrg, overdue: overdue.length, empty: !list.length && !overdue.length };
}
