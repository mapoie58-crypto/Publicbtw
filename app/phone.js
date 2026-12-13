"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Call, { callApi } from "./call";

export default function Phone({ state, number, contacts = [], apps = [], staff, id, code, reports = [] }) {
  const [app, setApp] = useState(null), [dial, setDial] = useState(""), [msg, setMsg] = useState("");
  const router = useRouter();
  const on = (a) => apps.find((x) => x.id === a)?.enabled;
  async function act(body) {
    const r = await fetch("/api/do", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setMsg((await r.json()).error || "C’est fait");
    router.refresh();
  }
  const submit = (action) => (e) => { e.preventDefault(); act({ action, ...Object.fromEntries(new FormData(e.target)) }); e.target.reset(); };
  const start = async (voice) => setMsg((await callApi({ action: "start", number: dial, voice })) || "Appel lancé");
  const open = (a) => { setApp(a); setMsg(""); };
  const icon = (key, emoji, label) => <button className="icon" onClick={() => open(key)}><span className={"i-" + key}>{emoji}</span>{label}</button>;

  let screen;
  if (state === "login") screen = <div className="center"><h1>Corse RP</h1><a className="btn" href="/api/auth">Se connecter avec Discord</a></div>;
  else if (state === "banned") screen = <div className="center"><h1>Compte suspendu</h1><p>Ouvre un ticket sur le Discord.</p></div>;
  else if (app === "staff") screen = <>
    <h2>Modération</h2>
    <form onSubmit={submit("create")}><input name="discordId" placeholder="ID Discord" required /><input name="roblox" placeholder="Pseudo Roblox" required /><button className="btn">Créer le compte</button></form>
    <form onSubmit={(e) => { e.preventDefault(); act({ action: e.nativeEvent.submitter.value, discordId: e.target.discordId.value }); }}>
      <input name="discordId" placeholder="ID Discord" required />
      <button className="btn" value="ban">Suspendre</button><button className="btn" value="unban">Rétablir</button></form>
    {apps.map((a) => <button className="row" key={a.id} onClick={() => act({ action: "toggle", app: a.id, enabled: !a.enabled })}>
      App {a.id} : {a.enabled ? "activée (couper)" : "coupée (activer)"}</button>)}
    <h2>Signalements</h2>
    {!reports.length && <p>Aucun signalement en attente.</p>}
    {reports.map((r) => <div key={r.id}><p>{r.reason}. Signalé par {r.reporter}. Appel entre {r.calls.caller} et {r.calls.callee}.</p>
      {r.calls.messages.map((m) => <p key={m.id}>{m.sender} : {m.body}</p>)}
      <button className="btn" onClick={() => act({ action: "resolve", report: r.id })}>Marquer traité</button></div>)}
  </>;
  else if (state === "new") screen = <div className="center"><h1>Pas encore de compte</h1>
    <p>Mets ce code dans la description de ton profil Roblox :</p><strong>{code}</strong>
    <p>Puis ouvre un ticket sur discord.gg/corserp avec ton pseudo Roblox et cet ID :</p><strong>{id}</strong>
    {staff && <button className="btn" onClick={() => open("staff")}>Modération</button>}</div>;
  else if (state === "away") screen = <div className="center"><h1>Rejoins le serveur RP</h1><p>Le téléphone s’ouvre quand tu es en jeu.</p></div>;
  else if (app === "contacts") screen = <><h2>Contacts</h2>
    <form onSubmit={submit("addContact")}><input name="name" placeholder="Nom" maxLength={30} required /><input name="number" placeholder="06123456" pattern="06[0-9]{6}" required /><button className="btn">Ajouter</button></form>
    {!contacts.length && <p>Aucun contact. Ajoute le premier ci-dessus.</p>}
    {contacts.map((c) => <div className="row" key={c.id}><span onClick={() => { setDial(c.number); open("phone"); }}>{c.name} · {c.number}</span>
      <button onClick={() => act({ action: "delContact", id: c.id })} aria-label="Supprimer">✕</button></div>)}</>;
  else if (app === "phone") screen = <><h2 className="dial">{dial || "Numéro"}</h2>
    <p className="c">{contacts.find((c) => c.number === dial)?.name}</p>
    <div className="pad">{["1","2","3","4","5","6","7","8","9","⌫","0","📞"].map((k) =>
      <button key={k} onClick={() => k === "⌫" ? setDial(dial.slice(0, -1)) : k === "📞" ? start(true) : setDial((dial + k).slice(0, 8))}>{k}</button>)}</div>
    <button className="row" onClick={() => start(false)}>Appel écrit (RP)</button></>;
  else screen = <><p className="c">Mon numéro : {number}</p><div className="grid">
    {on("phone") && icon("phone", "📞", "Téléphone")}{on("contacts") && icon("contacts", "👤", "Contacts")}{staff && icon("staff", "🛡️", "Staff")}</div></>;

  return <main className="phone"><div className="island" />{state === "ok" && on("phone") && <Call />}<section>{screen}{msg && <p className="c" role="status">{msg}</p>}</section>
    {app && <button className="home" onClick={() => open(null)} aria-label="Accueil" />}
    {state !== "login" && !app && <button className="out" onClick={() => act({ action: "logout" })}>Se déconnecter</button>}</main>;
}
