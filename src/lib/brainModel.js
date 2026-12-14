// Which OpenRouter model ATLAS thinks with. Saved in this browser (for speed) and as a
// record (AtlasMeta "brain_model"), so the choice syncs to the database and every device.
// Empty means "automatic": the best free models available today.
import { base44 } from '@/api/base44Client';

export const MODEL_KEY = 'atlas_openrouter_model';
const REC_ID = 'brain_model';

export const currentModel = () => (localStorage.getItem(MODEL_KEY) || '').trim();

export async function setBrainModel(id, meta = {}) {
  const model = String(id || '').trim();
  if (model) localStorage.setItem(MODEL_KEY, model); else localStorage.removeItem(MODEL_KEY);
  const rec = { model, name: meta.name || '', free: !!meta.free, updated_at: new Date().toISOString() };
  try {
    const existing = await base44.entities.AtlasMeta.get(REC_ID);
    if (existing) await base44.entities.AtlasMeta.update(REC_ID, rec);
    else await base44.entities.AtlasMeta.create({ id: REC_ID, ...rec });
  } catch {}
  return model;
}

// At unlock: take the choice saved in the database, so a pick on one device holds on all.
export async function loadBrainModel() {
  try {
    const rec = await base44.entities.AtlasMeta.get(REC_ID);
    if (rec && typeof rec.model === 'string') {
      if (rec.model) localStorage.setItem(MODEL_KEY, rec.model); else localStorage.removeItem(MODEL_KEY);
    } else {
      // Nothing picked with the new picker yet: drop whatever the old typed-in box held
      // (often a free model OpenRouter has since retired) and use automatic free models.
      localStorage.removeItem(MODEL_KEY);
    }
  } catch {}
}

let listCache = null;
export async function fetchModelList(force = false) {
  if (listCache && !force) return listCache;
  const r = await fetch('/api/brain', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'models' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(j.error || 'Could not load the model list.');
  listCache = j;
  return j;
}
