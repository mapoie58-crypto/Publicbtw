import { db, session, code } from "../lib/server";
import { isInGame } from "../lib/presence";
import Phone from "./phone";
export const dynamic = "force-dynamic";

export default async function Page() {
  const s = await session();
  if (!s) return <Phone state="login" />;
  const d = db();
  const { data: me } = await d.from("accounts").select().eq("discord_id", s.id).maybeSingle();
  if (me?.banned) return <Phone state="banned" />;
  const { data: apps } = await d.from("apps").select();
  const allowed = me ? await isInGame(me) : false;
  const contacts = allowed && apps.find((a) => a.id === "contacts")?.enabled
    ? (await d.from("contacts").select("id,name,number").eq("owner", s.id).order("name")).data : [];
  const reports = s.staff ? (await d.from("reports").select("id,reason,reporter,calls(caller,callee,messages(id,sender,body))")
    .eq("done", false).order("id").limit(20)).data || [] : [];
  return <Phone reports={reports} state={allowed ? "ok" : me ? "away" : "new"} number={me?.number} contacts={contacts}
    apps={apps} staff={s.staff} id={s.id} code={code(s.id)} />;
}
