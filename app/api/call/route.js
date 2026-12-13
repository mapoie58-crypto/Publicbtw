import { NextResponse } from "next/server";
import { db, session, limited } from "../../../lib/server";
import { isInGame } from "../../../lib/presence";

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

async function context() {
  const s = await session();
  if (!s) return {};
  const d = db();
  const { data: me } = await d.from("accounts").select().eq("discord_id", s.id).maybeSingle();
  const { data: app } = await d.from("apps").select().eq("id", "phone").single();
  if (!me || me.banned || !app?.enabled || !(await isInGame(me))) return {};
  // Une sonnerie expire après 45 s, un appel après 30 min
  const old = (ms) => new Date(Date.now() - ms).toISOString();
  await d.from("calls").update({ status: "ended" }).eq("status", "ringing").lt("created_at", old(45000));
  await d.from("calls").update({ status: "ended" }).eq("status", "active").lt("created_at", old(1800000));
  return { d, id: s.id };
}
async function current(d, id) {
  const { data } = await d.from("calls").select().or(`caller.eq.${id},callee.eq.${id}`).neq("status", "ended")
    .order("id", { ascending: false }).limit(1);
  return data?.[0];
}

export async function GET() {
  const { d, id } = await context();
  if (!d) return fail("Accès refusé", 403);
  const c = await current(d, id);
  if (!c) return NextResponse.json({ call: null });
  const mine = c.caller === id;
  const { data: other } = await d.from("accounts").select("number").eq("discord_id", mine ? c.callee : c.caller).single();
  const { data: messages } = await d.from("messages").select("id,sender,body").eq("call_id", c.id).order("id").limit(200);
  const ice = c.voice && c.status === "active" && process.env.TURN_URL
    ? { urls: process.env.TURN_URL, username: process.env.TURN_USERNAME, credential: process.env.TURN_PASSWORD } : null;
  return NextResponse.json({ call: { id: c.id, voice: c.voice, status: c.status, mine, number: other.number,
    offer: c.offer, answer: c.answer, ice, messages: messages.map((m) => ({ id: m.id, body: m.body, me: m.sender === id })) } });
}

export async function POST(req) {
  if (req.headers.get("origin") !== new URL(process.env.SITE_URL).origin) return fail("Refusé", 403);
  const { d, id } = await context();
  if (!d) return fail("Accès refusé", 403);
  if (await limited(d, id)) return fail("Trop d’actions, attends une minute", 429);
  const b = await req.json().catch(() => ({}));
  const c = await current(d, id);
  const ok = () => NextResponse.json({ ok: true });

  if (b.action === "start") {
    if (b.voice && !process.env.TURN_URL) return fail("Appels vocaux pas encore configurés");
    const { data: to } = await d.from("accounts").select().eq("number", String(b.number)).eq("banned", false).maybeSingle();
    if (!to || to.discord_id === id) return fail("Numéro indisponible");
    if (c || (await current(d, to.discord_id))) return fail("Ligne occupée");
    await d.from("calls").insert({ caller: id, callee: to.discord_id, voice: !!b.voice });
    return ok();
  }
  if (b.action === "report") {
    const { data: call } = await d.from("calls").select().eq("id", Number(b.callId) || 0).maybeSingle();
    if (!call || ![call.caller, call.callee].includes(id)) return fail("Appel introuvable");
    await d.from("reports").insert({ call_id: call.id, reporter: id, reason: String(b.reason || "Signalement").slice(0, 300) });
    return ok();
  }
  if (!c || c.id !== b.callId) return fail("Appel terminé");
  const mine = c.caller === id, update = (v) => d.from("calls").update(v).eq("id", c.id);
  if (b.action === "accept" && !mine && c.status === "ringing") await update({ status: "active" });
  else if (b.action === "hangup") await update({ status: "ended" });
  else if (b.action === "sdp" && c.voice && c.status === "active" && typeof b.sdp === "string" && b.sdp.length < 20000)
    await update(mine ? { offer: b.sdp } : { answer: b.sdp });
  else if (b.action === "msg" && c.status === "active") {
    const body = String(b.body || "").trim().slice(0, 300);
    if (body) await d.from("messages").insert({ call_id: c.id, sender: id, body });
  } else return fail("Action impossible");
  return ok();
}
