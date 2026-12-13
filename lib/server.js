import { createClient } from "@supabase/supabase-js";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { createHmac } from "crypto";

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET trop court");
  return new TextEncoder().encode(s);
};
export const db = () => createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
export const sign = (data) => new SignJWT(data).setProtectedHeader({ alg: "HS256" }).setExpirationTime("2h").sign(secret());
export async function session() {
  const token = (await cookies()).get("session")?.value;
  if (!token) return null;
  try { return (await jwtVerify(token, secret(), { algorithms: ["HS256"] })).payload; } catch { return null; }
}
export const code = (discordId) => "CRP-" + createHmac("sha256", secret()).update(discordId).digest("hex").slice(0, 8).toUpperCase();

// 40 actions par minute et par compte
export async function limited(d, who) {
  const { error } = await d.from("hits").insert({ who });
  const since = new Date(Date.now() - 60000).toISOString();
  const { count } = await d.from("hits").select("*", { count: "exact", head: true }).eq("who", who).gt("at", since);
  await d.from("hits").delete().eq("who", who).lt("at", since);
  return !!error || count === null || count > 40;
}
