// Live object detection on the device camera — runs fully in the browser
// with TensorFlow.js and the COCO-SSD model (80 everyday objects: people,
// phones, cups, cars, dogs, laptops...). Nothing is uploaded: frames stay on
// the phone. The model (about 5 MB) downloads the first time it is used.

let modelPromise = null;
export let detectorError = '';

// The model's files are served by ATLAS itself (public/models), so no outside download
// can block it; Google's copy is the backup.
const MODEL_URLS = [
  '/models/ssdlite_mobilenet_v2/model.json',
  'https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/model.json',
];

/** Loads the detector once and reuses it (code is split into its own chunk).
 *  Tries the phone's graphics chip first and falls back to the plain processor,
 *  which is slower but works on phones where WebGL is off or broken. */
export function loadDetector() {
  if (!modelPromise) {
    modelPromise = (async () => {
      let tf, cocoSsd;
      try {
        tf = await import('@tensorflow/tfjs');
        cocoSsd = await import('@tensorflow-models/coco-ssd');
      } catch (e) {
        // An old open copy of Atlas asking for files from before an update: reload.
        const { reloadIfStale } = await import('@/lib/freshness');
        reloadIfStale(e);
        throw e;
      }
      const errors = [];
      for (const backend of ['webgl', 'cpu']) {
        try {
          if (!(await tf.setBackend(backend))) throw new Error(`${backend} not available`);
          await tf.ready();
        } catch (e) { errors.push(`${backend}: ${e?.message || e}`); continue; }
        for (const modelUrl of MODEL_URLS) {
          try {
            const model = await cocoSsd.load({ base: 'lite_mobilenet_v2', modelUrl });
            detectorError = '';
            return model;
          } catch (e) { errors.push(`${backend} ${modelUrl.startsWith('/') ? 'local' : 'google'}: ${e?.message || e}`); }
        }
      }
      detectorError = errors.join(' | ').slice(0, 600);
      throw new Error(detectorError || 'detector failed');
    })().catch((e) => { modelPromise = null; throw e; });
  }
  return modelPromise;
}

/** Detects objects in a playing <video>. Returns [{ label, score, box:[x,y,w,h] }]. */
export async function detectFrame(model, video, minScore = 0.5) {
  if (!model || !video || video.readyState < 2) return [];
  const preds = await model.detect(video, 12, minScore);
  return preds.map((p) => ({ label: p.class, score: p.score, box: p.bbox }));
}

/** "2 people, a cup and a laptop" */
export function describeObjects(objects) {
  const counts = {};
  objects.forEach((o) => { counts[o.label] = (counts[o.label] || 0) + 1; });
  const parts = Object.entries(counts).map(([label, n]) => {
    if (n === 1) return `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label}`;
    const plural = label === 'person' ? 'people' : label.endsWith('s') ? label : `${label}s`;
    return `${n} ${plural}`;
  });
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
