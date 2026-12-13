import { NextResponse } from "next/server";
import { randomInt } from "crypto";
import { db, session, code, limited } from "../../../lib/server";
import { isInGame } from "../../../lib/presence";

const reply = (error, status = 400) => NextResponse.json(error ? { error } : { ok: true }, { status: error ? status : 200 });

export async function POST(req) {
  if (req.headers.get("origin") !== new URL(process.env.SITE_URL).origin) return reply("Refusé", 403);
  const s = await session();
  if (!s) return reply("Reconnecte-toi", 401);
  const d0 = db();
  if (await limited(d0, s.id)) return reply("Trop d’actions, attends une minute", 429);
  const b = await req.json().catch(() => ({}));
  const d = d0;
  const { data: me } = await d.from("accounts").select().eq("discord_id", s.id).maybeSingle();
  if (me?.banned) return reply("Compte suspendu", 403);

  if (b.action === "logout") { const r = reply(); r.cookies.delete("session"); return r; }

  if (["addContact", "delContact"].includes(b.action)) {
    if (!me || !(await isInGame(me))) return reply("Accès refusé", 403);
    const { data: app } = await d.from("apps").select().eq("id", "contacts").single();
    if (!app?.enabled) return reply("App désactivée", 403);
    if (b.action === "delContact") {
      await d.from("contacts").delete().eq("id", Number(b.id) || 0).eq("owner", s.id);
      return reply();
    }
    const name = String(b.name || "").trim(), number = String(b.number || "");
    if (!name || name.length > 30 || !/^06\d{6}$/.test(number)) return reply("Nom ou numéro invalide (06 + 6 chiffres)");
    const { count } = await d.from("contacts").select("id", { count: "exact", head: true }).eq("owner", s.id);
    if (count >= 100) return reply("100 contacts maximum");
    await d.from("contacts").insert({ owner: s.id, name, number });
    return reply();
  }

  if (!s.staff) return reply("Réservé au staff", 403);
  let target = String(b.discordId || "");
  if (b.action === "create") {
    const username = String(b.roblox || "").trim();
    if (!/^\d{17,20}$/.test(target) || !/^\w{3,20}$/.test(username)) return reply("ID Discord ou pseudo invalide");
    const found = await fetch("https://users.roblox.com/v1/usernames/users", { method: "POST",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usernames: [username] }) }).then((r) => r.json());
    const user = found.data?.[0];
    if (!user) return reply("Compte Roblox introuvable");
    const profile = await fetch("https://users.roblox.com/v1/users/" + user.id).then((r) => r.json());
    if (!profile.description?.includes(code(target))) return reply("Code absent de la description Roblox");
    const { error } = await d.from("accounts").insert({ discord_id: target, roblox_id: user.id, roblox_name: user.name,
      number: "06" + randomInt(0, 1000000).toString().padStart(6, "0") });
    if (error) return reply("Compte déjà lié (ou réessaie)");
  } else if (b.action === "ban" || b.action === "unban") {
    const { data } = await d.from("accounts").update({ banned: b.action === "ban" }).eq("discord_id", target).select();
    if (!data?.length) return reply("Compte introuvable");
  } else if (b.action === "toggle" && ["contacts", "phone"].includes(b.app)) {
    target = b.app;
    await d.from("apps").update({ enabled: !!b.enabled }).eq("id", b.app);
  } else if (b.action === "resolve") {
    target = String(Number(b.report) || 0);
    await d.from("reports").update({ done: true }).eq("id", Number(target));
  } else return reply("Action inconnue");
  await d.from("logs").insert({ staff: s.id, action: b.action, target });
  return reply();
}
