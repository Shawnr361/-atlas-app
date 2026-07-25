import { useEffect, useState } from 'react';

const css = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=JetBrains+Mono:wght@400;500&display=swap');
.ag-root{position:fixed;inset:0;z-index:9999;overflow:hidden;display:flex;align-items:center;
  font-family:'Space Grotesk',system-ui,sans-serif;color:#e6f6fb;
  background:
    radial-gradient(1200px 620px at 82% -12%, rgba(34,211,238,.12), transparent 60%),
    radial-gradient(900px 520px at 8% 112%, rgba(20,184,166,.12), transparent 60%),
    linear-gradient(180deg,#04070b 0%,#060c13 52%,#04060a 100%);}
.ag-grid{position:absolute;inset:-2px;pointer-events:none;opacity:.5;
  background-image:linear-gradient(rgba(34,211,238,.07) 1px,transparent 1px),
    linear-gradient(90deg,rgba(34,211,238,.07) 1px,transparent 1px);
  background-size:46px 46px;-webkit-mask-image:radial-gradient(120% 90% at 50% 40%,#000 35%,transparent 80%);
  mask-image:radial-gradient(120% 90% at 50% 40%,#000 35%,transparent 80%);animation:ag-grid 22s linear infinite;}
.ag-stars{position:absolute;inset:0;pointer-events:none;opacity:.7;
  background-image:
    radial-gradient(1.4px 1.4px at 18% 28%,rgba(255,255,255,.7),transparent),
    radial-gradient(1.2px 1.2px at 72% 18%,rgba(186,230,253,.7),transparent),
    radial-gradient(1.6px 1.6px at 42% 72%,rgba(255,255,255,.55),transparent),
    radial-gradient(1.1px 1.1px at 88% 64%,rgba(125,211,252,.6),transparent),
    radial-gradient(1.3px 1.3px at 30% 88%,rgba(255,255,255,.5),transparent);}
.ag-vignette{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 220px 40px rgba(0,0,0,.75);}
.ag-orb{position:absolute;right:-120px;top:50%;width:420px;height:420px;transform:translateY(-50%);
  border-radius:50%;filter:blur(70px);pointer-events:none;
  background:radial-gradient(circle at 50% 50%,rgba(34,211,238,.30),rgba(13,148,136,.10) 45%,transparent 70%);
  animation:ag-breathe 6.5s ease-in-out infinite;}
.ag-panel{position:relative;z-index:2;width:min(440px,92vw);padding:34px 30px 26px;
  border-left:2px solid rgba(34,211,238,.55);
  background:linear-gradient(180deg,rgba(8,16,22,.72),rgba(6,11,16,.55));
  box-shadow:0 30px 80px -30px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.04);
  animation:ag-up .6s cubic-bezier(.2,.8,.2,1) both;}
.ag-tag{display:flex;align-items:center;gap:9px;font-family:'JetBrains Mono',monospace;
  font-size:11px;letter-spacing:.28em;color:#67e8f9;text-transform:uppercase;}
.ag-dot{width:8px;height:8px;border-radius:50%;background:#22d3ee;box-shadow:0 0 12px #22d3ee;animation:ag-blink 1.8s ease-in-out infinite;}
.ag-h{margin:18px 0 6px;font-weight:700;font-size:clamp(34px,7vw,52px);line-height:.98;letter-spacing:-.02em;color:#f3fdff;}
.ag-h span{color:#22d3ee;}
.ag-voice{margin:0 0 26px;font-style:italic;font-size:14.5px;line-height:1.5;color:#8aa6b2;}
.ag-label{display:block;font-family:'JetBrains Mono',monospace;font-size:10.5px;letter-spacing:.24em;color:#7dd3fc;margin-bottom:8px;text-transform:uppercase;}
.ag-field{display:flex;align-items:center;gap:10px;padding:0 14px;height:52px;border-radius:12px;
  border:1px solid rgba(34,211,238,.22);background:rgba(2,8,12,.6);transition:.25s;}
.ag-field:focus-within{border-color:#22d3ee;box-shadow:0 0 0 4px rgba(34,211,238,.14),0 0 26px -6px rgba(34,211,238,.5);}
.ag-input{flex:1;background:transparent;border:0;outline:0;color:#eafcff;font-size:16px;letter-spacing:.06em;
  font-family:'JetBrains Mono',monospace;}
.ag-input::placeholder{color:#3f5a66;letter-spacing:.02em;}
.ag-eye{background:transparent;border:0;color:#67e8f9;cursor:pointer;font-size:12px;font-family:'JetBrains Mono',monospace;letter-spacing:.1em;padding:4px 2px;}
.ag-btn{margin-top:18px;width:100%;height:52px;border:0;border-radius:12px;cursor:pointer;
  font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:15px;letter-spacing:.04em;color:#04121a;
  background:linear-gradient(180deg,#67e8f9,#22d3ee);box-shadow:0 12px 30px -12px rgba(34,211,238,.7);
  transition:transform .15s ease,box-shadow .25s ease,filter .2s ease;}
.ag-btn:hover{transform:translateY(-2px);box-shadow:0 18px 38px -12px rgba(34,211,238,.85);}
.ag-btn:active{transform:translateY(0) scale(.99);}
.ag-btn:disabled{filter:grayscale(.4) brightness(.8);cursor:default;transform:none;}
.ag-status{min-height:20px;margin-top:14px;font-size:13px;font-family:'JetBrains Mono',monospace;}
.ag-err{color:#fda4af;} .ag-hint{color:#5f7c88;}
.ag-foot{margin-top:22px;font-size:11px;color:#3f5a66;font-family:'JetBrains Mono',monospace;letter-spacing:.04em;}
.ag-shake{animation:ag-shake .42s cubic-bezier(.36,.07,.19,.97) both;}
.ag-success{position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(circle at 50% 50%,rgba(4,12,16,.92),rgba(4,8,12,.98));animation:ag-up .4s ease both;}
.ag-check{width:84px;height:84px;} .ag-check path{stroke:#22d3ee;stroke-width:5;fill:none;stroke-linecap:round;stroke-linejoin:round;
  stroke-dasharray:60;stroke-dashoffset:60;animation:ag-draw .5s .1s ease forwards;}
@keyframes ag-grid{from{background-position:0 0,0 0}to{background-position:46px 46px,46px 46px}}
@keyframes ag-breathe{0%,100%{opacity:.55;transform:translateY(-50%) scale(1)}50%{opacity:.9;transform:translateY(-50%) scale(1.08)}}
@keyframes ag-blink{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes ag-up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
@keyframes ag-shake{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-7px)}40%,60%{transform:translateX(7px)}}
@keyframes ag-draw{to{stroke-dashoffset:0}}
`;

const TOKEN_KEY = 'atlas_gate_token';

export default function PasscodeGate({ onUnlock }) {
  const [phase, setPhase] = useState('checking');
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return setPhase('locked');
      try {
        const r = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
        const j = await r.json().catch(() => ({}));
        if (j.ok) return onUnlock();
      } catch {}
      setPhase('locked');
    })();
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && j.token) {
        localStorage.setItem(TOKEN_KEY, j.token);
        setPhase('success');
        setTimeout(() => onUnlock(), 820);
      } else {
        setErr(j.error === 'wrong key' ? 'Wrong key. Try again, abegi.' : (j.error || 'Hmm, that didn\'t open it.'));
        setShake((s) => s + 1);
      }
    } catch {
      setErr('Couldn\'t reach the gate. Is it deployed?');
        setShake((s) => s + 1);
    } finally { setBusy(false); }
  }

  if (phase === 'checking') {
    return (<div className="ag-root"><style>{css}</style><div className="ag-grid" /><div className="ag-stars" /><div className="ag-orb" /><div className="ag-vignette" />
      <div className="ag-panel"><div className="ag-tag"><span className="ag-dot" />checking the lock…</div></div></div>);
  }

  return (
    <div className="ag-root">
      <style>{css}</style>
      <div className="ag-grid" /><div className="ag-stars" /><div className="ag-orb" /><div className="ag-vignette" />
      {phase === 'success' && (
        <div className="ag-success"><svg className="ag-check" viewBox="0 0 60 60"><path d="M14 31 L25 42 L46 18" /></svg></div>
      )}
      <div className="ag-panel">
        <div className="ag-tag"><span className="ag-dot" />ATLAS // access control</div>
        <h1 className="ag-h">The <span>airlock.</span></h1>
        <p className="ag-voice">Na you get this house — drop the key make I open am. 🔑</p>
        <form onSubmit={submit}>
          <label className="ag-label" htmlFor="ag-key">Access key</label>
          <div key={shake} className={shake ? 'ag-shake' : ''}>
            <div className="ag-field">
              <input id="ag-key" className="ag-input" type={show ? 'text' : 'password'} autoComplete="current-password"
                placeholder="••••••••••" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
              <button type="button" className="ag-eye" onClick={() => setShow((s) => !s)} tabIndex={-1}>{show ? 'HIDE' : 'SHOW'}</button>
            </div>
          </div>
          <button className="ag-btn" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Unlock ATLAS'}</button>
        </form>
        <div className="ag-status">{err ? <span className="ag-err">{err}</span> : <span className="ag-hint">One key, one owner. It never leaves this server.</span>}</div>
        <div className="ag-foot">single-owner gate · session lasts 30 days · change the key anytime in Vercel</div>
      </div>
    </div>
  );
}
