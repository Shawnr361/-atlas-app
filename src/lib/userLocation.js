// Where Tee is, for weather and anything local. Defaults to Kaduna.
// Saved as a record (AtlasMeta "location"), so it syncs to the database and every device.
// "I'm in Abuja" changes it; "use my location" uses the phone's location if Tee allows it.
import { base44 } from '@/api/base44Client';

const DEFAULT = { name: 'Kaduna', lat: 10.5222, lon: 7.4383, source: 'default' };
const REC_ID = 'location';

export async function getUserLocation() {
  try {
    const rec = await base44.entities.AtlasMeta.get(REC_ID);
    if (rec && Number.isFinite(rec.lat) && Number.isFinite(rec.lon)) {
      if (rec.source === 'device') {
        const fresh = await deviceCoords(false);
        if (fresh) return { ...rec, ...fresh };
      }
      return rec;
    }
  } catch {}
  return DEFAULT;
}

async function save(loc) {
  const rec = { ...loc, updated_at: new Date().toISOString() };
  const existing = await base44.entities.AtlasMeta.get(REC_ID);
  if (existing) await base44.entities.AtlasMeta.update(REC_ID, rec);
  else await base44.entities.AtlasMeta.create({ id: REC_ID, ...rec });
  return rec;
}

// Finds a town by name, preferring places in Nigeria. Free, no key.
export async function setLocationByName(place) {
  const name = String(place || '').trim();
  if (!name) return null;
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&language=en&format=json`);
  const j = await r.json().catch(() => ({}));
  const results = Array.isArray(j.results) ? j.results : [];
  const hit = results.find((x) => x.country_code === 'NG') || results[0];
  if (!hit) return null;
  return save({ name: hit.name, region: hit.admin1 || '', country: hit.country || '', lat: hit.latitude, lon: hit.longitude, source: 'named' });
}

// The phone's own location. ask=true shows the browser's permission prompt.
async function deviceCoords(ask) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
  try {
    if (!ask && navigator.permissions?.query) {
      const p = await navigator.permissions.query({ name: 'geolocation' });
      if (p.state !== 'granted') return null;
    }
  } catch { if (!ask) return null; }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { timeout: 8000, maximumAge: 10 * 60 * 1000 },
    );
  });
}

export async function switchToDeviceLocation() {
  const c = await deviceCoords(true);
  if (!c) return null;
  let name = 'your current location';
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${c.lat}&longitude=${c.lon}&localityLanguage=en`);
    const j = await r.json();
    name = j.city || j.locality || j.principalSubdivision || name;
  } catch {}
  return save({ name, ...c, source: 'device' });
}

const STOP = /\s+(?:and|not|instead|please|now|today|because|but|so|for|from|anymore|any more)\b.*$/i;
const clean = (s) => String(s || '').replace(STOP, '').replace(/[.,!?;:]+$/, '').trim();

/** Spots "I'm in Kaduna", "my location is Abuja", "weather from Kaduna", "use my location". */
export function detectLocationCommand(text) {
  const t = String(text || '').trim();
  if (/\buse my (current |device |phone'?s? |real )?location\b/i.test(t)) return { kind: 'device' };
  let m = t.match(/\b(?:i'?m|i am|i live|i stay|i'?m based|i am based)\s+(?:currently\s+|now\s+)?(?:in|at)\s+([A-Za-z][A-Za-z' -]{1,40})/i);
  if (!m) m = t.match(/\b(?:my location is|set (?:my )?location to|change (?:my )?location to|my city is)\s+([A-Za-z][A-Za-z' -]{1,40})/i);
  if (!m && /\b(remember|memory|always|default|should|update|set|change)\b/i.test(t)) {
    m = t.match(/\bweather (?:from|for|in|of)\s+([A-Za-z][A-Za-z' -]{1,40})/i);
  }
  if (!m) return null;
  const place = clean(m[1]).split(/\s+/).slice(0, 3).join(' ');
  if (!place || /^(the|a|an|my|your|our|his|her|their|this|that|here|there|bed|town|school|work|office|traffic|class|love|trouble|pain|charge|need|time|a hurry)\b/i.test(place)) return null;
  return { kind: 'named', place };
}

export async function handleLocationCommand(cmd) {
  try {
    if (cmd.kind === 'device') {
      const loc = await switchToDeviceLocation();
      return loc
        ? `Done. I'll use your phone's location for weather from now on. Right now that's ${loc.name}.`
        : "I couldn't get your phone's location. If your browser asked, allow location for this site and try again, or just tell me your town.";
    }
    const loc = await setLocationByName(cmd.place);
    return loc
      ? `Got it. You're in ${loc.name}${loc.region && loc.region !== loc.name ? `, ${loc.region}` : ''}, so I'll give you weather for there from now on.`
      : `I couldn't find a place called ${cmd.place}. Try the town's full name.`;
  } catch {
    return "I couldn't save your location just now. Try again in a minute.";
  }
}
