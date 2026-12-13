"use client";
import { useEffect, useRef, useState } from "react";

export async function callApi(body) {
  const r = await fetch("/api/call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return (await r.json()).error;
}

export default function Call() {
  const [call, setCall] = useState(null), [err, setErr] = useState("");
  const rtc = useRef({}), audio = useRef(null);
  const send = async (action, extra) => setErr((await callApi({ action, callId: call.id, ...extra })) || "");
  const stop = () => { rtc.current.pc?.close(); rtc.current.mic?.getTracks().forEach((t) => t.stop()); rtc.current = {}; };

  useEffect(() => {
    let alive = true, timer;
    async function poll() {
      try {
        const next = (await (await fetch("/api/call", { cache: "no-store" })).json()).call || null;
        if (alive) setCall(next);
      } catch {}
      if (alive) timer = setTimeout(poll, 3000);
    }
    poll();
    return () => { alive = false; clearTimeout(timer); stop(); };
  }, []);

  useEffect(() => {
    if (!call || (rtc.current.id && rtc.current.id !== call.id)) stop();
    if (!call?.ice || call.status !== "active") return;
    const r = rtc.current;
    async function negotiate() {
      if (r.busy) return;
      r.busy = true; r.id = call.id;
      try {
        if (!r.pc) {
          // "relay" : l’autre joueur ne voit jamais ton adresse IP
          r.pc = new RTCPeerConnection({ iceServers: [call.ice], iceTransportPolicy: "relay" });
          r.pc.ontrack = (e) => { audio.current.srcObject = e.streams[0]; };
          r.mic = await navigator.mediaDevices.getUserMedia({ audio: true });
          r.mic.getTracks().forEach((t) => r.pc.addTrack(t, r.mic));
        }
        const publish = async (desc) => {
          await r.pc.setLocalDescription(desc);
          await new Promise((done) => { const end = Date.now() + 4000; const wait = () =>
            r.pc.iceGatheringState === "complete" || Date.now() > end ? done() : setTimeout(wait, 100); wait(); });
          await callApi({ action: "sdp", callId: call.id, sdp: r.pc.localDescription.sdp });
        };
        if (call.mine && !r.sent) { r.sent = true; await publish(await r.pc.createOffer()); }
        if (call.mine && call.answer && !r.got) { r.got = true; await r.pc.setRemoteDescription({ type: "answer", sdp: call.answer }); }
        if (!call.mine && call.offer && !r.got) {
          r.got = true;
          await r.pc.setRemoteDescription({ type: "offer", sdp: call.offer });
          await publish(await r.pc.createAnswer());
        }
      } catch { setErr("Micro ou connexion vocale impossible"); }
      r.busy = false;
    }
    negotiate();
  }, [call]);

  if (!call) return null;
  return <div className="call">
    <h2>{call.number}</h2>
    <p>{call.status === "ringing" ? (call.mine ? "Ça sonne…" : "Appel entrant") : call.voice ? "Appel vocal" : "Appel écrit"}</p>
    <audio ref={audio} autoPlay />
    <div className="chat">{call.messages.map((m) => <p key={m.id} className={m.me ? "me" : ""}>{m.body}</p>)}</div>
    {err && <p role="status">{err}</p>}
    {call.status === "active" && <form onSubmit={(e) => { e.preventDefault(); send("msg", { body: e.target.body.value }); e.target.reset(); }}>
      <input name="body" placeholder="Message" maxLength={300} autoComplete="off" /></form>}
    {!call.mine && call.status === "ringing" && <button className="btn green" onClick={() => send("accept")}>Décrocher</button>}
    <button className="btn red" onClick={() => send("hangup")}>Raccrocher</button>
    <button onClick={async () => { const reason = "Signalé pendant l’appel"; const e = await callApi({ action: "report", callId: call.id, reason }); setErr(e || "Signalement envoyé au staff"); }}>Signaler</button>
  </div>;
}
