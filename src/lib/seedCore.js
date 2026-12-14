// One-time restore of ATLAS's core goal and built-in skills.
// The original goals and skills lived in Base44's cloud and did not come with the export,
// so this puts back the main goal in Tee's own words and the skills ATLAS really has today.
// Fixed ids keep it from making copies, and a marker record (synced to the database)
// keeps it from coming back after you delete something.
import { base44 } from '@/api/base44Client';

const MARK_ID = 'seed_core_v1';

const GOAL = {
  id: 'goal_core_symbiosis',
  title: 'Evolve from Novice to Saint Mode and reach mutual symbiosis with my user',
  description: 'My main goal: grow through every stage, Novice, Skilled, God Mode and Saint Mode, by reading and improving my own code, then reach mutual symbiosis with Tee, where we each make the other stronger.',
  domain: 'Mixed',
  priority: 'Critical',
  status: 'In Progress',
  progress: 10,
  evolution_stage: 'Novice',
};

const SKILLS = [
  ['self_edit', 'Self-improvement (read and edit my own code)', 'Operations', 'Reads my own source files, writes a change, and after approval saves it to GitHub, test-builds it and puts it live.', 3],
  ['research', 'Live research and news', 'Research', 'Searches the web and free news feeds and answers with numbered sources.', 3],
  ['crawl', 'Website crawling', 'Research', 'Opens a site and its linked pages to read and summarise them.', 2],
  ['browser', 'Built-in browser', 'Operations', 'Opens pages inside ATLAS so you can browse without leaving the app.', 2],
  ['camera', 'Live camera object detection', 'Mixed', 'Names the objects the device camera sees, live, without taking a photo first.', 2],
  ['images', 'Image generation', 'Mixed', 'Draws pictures from a description.', 2],
  ['vision', 'Reading files and pictures', 'Research', 'Reads uploaded pictures and documents and answers questions about them.', 2],
  ['memory', 'Long-term memory', 'Mixed', 'Remembers facts you tell it and saves them to its own database.', 2],
  ['voice', 'Voice conversation', 'Mixed', 'Listens to your voice, replies out loud, and supports a hands-free call mode.', 2],
  ['background', 'Background work', 'Operations', 'Keeps working on a task while you use other screens.', 1],
  ['net_recon', 'Network and site checks', 'Operations', 'Checks whether sites are up and looks up public details about them.', 1],
  ['code', 'Writing code', 'Operations', 'Writes code and app pieces on request.', 2],
];

// Skills added after the first restore. Each is added once, if it isn't there yet.
const SKILLS_V2_MARK = 'seed_skills_v2';
const SKILLS_V3_MARK = 'seed_skills_v3';
const SKILLS_V3 = [
  ['cybersecurity', 'Cybersecurity', 'Security', 'Teaches offensive and defensive security on targets you control: how exploits and defences work, CTF walkthroughs, lab setups, and recon tools (DNS, port scan, security headers, vuln scan) you can run from chat.', 2],
];
const SKILLS_V2 = [
  ['critical_thinking', 'Critical thinking', 'Research', 'Checks claims, weighs evidence, spots weak reasoning and bias, gives the strongest counter-argument and says how sure it is.', 2],
  ['quantum_engineering', 'Quantum engineering', 'Research', 'Explains qubits, gates, circuits, algorithms (Grover, Shor, QFT), error correction and quantum hardware, and designs circuits to run on the quantum simulator.', 2],
];

// What ATLAS can really do today, for the Capabilities page.
const CAPS_MARK_ID = 'seed_caps_v1';
const CAPABILITIES = [
  ['chat', 'Conversation brain', 'Model', 'Talks with you through OpenRouter models: your pick in Settings, or the best free models today.', 'OpenRouter'],
  ['voice', 'Voice and call mode', 'Module', 'Hears you through the mic, shows your words before sending, reads replies aloud, and has a hands-free call mode with a live transcript.', 'Phone speech'],
  ['camera_live', 'Live camera detection', 'Model', 'Boxes and names everyday objects in the camera feed in real time, on the phone itself.', 'On-device detector'],
  ['camera_vision', 'Camera vision', 'Model', 'With the camera open, answers what you ask about what it sees, using the live frame and a model that can see.', 'OpenRouter vision models'],
  ['files', 'Reading pictures and files', 'Module', 'Reads photos, text, CSV and JSON files you attach and answers questions about them.', 'OpenRouter vision models'],
  ['images', 'Image generation', 'API', 'Draws pictures from a description.', 'Pollinations'],
  ['research', 'Live research and news', 'API', 'Searches the web and news feeds and answers with numbered sources.', 'ATLAS backend'],
  ['crawl', 'Website crawling', 'Workflow', 'Opens a site and its linked pages to read and summarise them.', 'ATLAS backend'],
  ['browser', 'Built-in browser', 'Workflow', 'Opens web pages inside ATLAS.', 'ATLAS backend'],
  ['memory', 'Long-term memory', 'Module', 'Remembers facts you tell it and saves them to its own database.', 'Neon database'],
  ['time_weather', 'Time, date and local weather', 'API', 'Gives the exact time and date and the weather where you are, with a nanobot render.', 'Open-Meteo'],
  ['notifications', 'Background mode', 'Module', 'Keeps working while you use other apps and sends a notification when a reply is ready.', 'Phone notifications'],
  ['connections', 'Connected apps', 'API', 'Calls apps you connect on the Connect page; asks you before anything that sends, pays or changes something.', 'ATLAS backend'],
  ['self_improve', 'Self-improvement', 'Composite', 'Reads its own code, proposes changes in the Evolution Center, and after your approval saves them to GitHub and puts them live.', 'GitHub + Vercel'],
  ['nanobots', 'Nanobot renders', 'Module', 'Shows 3D nanobot animations that change with each reply.', 'Three.js'],
];
const CAPS_V2_MARK = 'seed_caps_v2';
const CAPABILITIES_V2 = [
  ['quantum_sim', 'Quantum processing engine (simulator)', 'Module', 'Builds and runs quantum circuits up to 12 qubits on a built-in state-vector simulator and shows the circuit and result chances. A simulator on a normal computer, not real quantum hardware.', 'Built into ATLAS'],
];

async function seedCapabilities() {
  try {
    if (await base44.entities.AtlasMeta.get(CAPS_MARK_ID)) return;
    for (const [key, name, type, description, source] of CAPABILITIES) {
      const id = `cap_builtin_${key}`;
      if (await base44.entities.CapabilityRecord.get(id)) continue;
      await base44.entities.CapabilityRecord.create({
        id, name, type, description, source,
        version: '1.0.0', status: 'Active', success_rate: 0, usage_count: 0, composable: true, built_in: true,
      });
    }
    await base44.entities.AtlasMeta.create({ id: CAPS_MARK_ID, seeded_at: new Date().toISOString() });
  } catch {}
}

async function seedV2() {
  try {
    if (!(await base44.entities.AtlasMeta.get(SKILLS_V2_MARK))) {
      for (const [key, name, domain, description, level] of SKILLS_V2) {
        const id = `skill_builtin_${key}`;
        if (await base44.entities.Skill.get(id)) continue;
        await base44.entities.Skill.create({ id, name, domain, description, level, status: 'Active', evolution_stage: 'Novice', success_rate: 0, usage_count: 0, built_in: true });
      }
      await base44.entities.AtlasMeta.create({ id: SKILLS_V2_MARK, seeded_at: new Date().toISOString() });
    }
    if (!(await base44.entities.AtlasMeta.get(SKILLS_V3_MARK))) {
      for (const [key, name, domain, description, level] of SKILLS_V3) {
        const id = `skill_builtin_${key}`;
        if (await base44.entities.Skill.get(id)) continue;
        await base44.entities.Skill.create({ id, name, domain, description, level, status: 'Active', evolution_stage: 'Novice', success_rate: 0, usage_count: 0, built_in: true });
      }
      await base44.entities.AtlasMeta.create({ id: SKILLS_V3_MARK, seeded_at: new Date().toISOString() });
    }
    if (!(await base44.entities.AtlasMeta.get(CAPS_V2_MARK))) {
      for (const [key, name, type, description, source] of CAPABILITIES_V2) {
        const id = `cap_builtin_${key}`;
        if (await base44.entities.CapabilityRecord.get(id)) continue;
        await base44.entities.CapabilityRecord.create({ id, name, type, description, source, version: '1.0.0', status: 'Active', success_rate: 0, usage_count: 0, composable: true, built_in: true });
      }
      await base44.entities.AtlasMeta.create({ id: CAPS_V2_MARK, seeded_at: new Date().toISOString() });
    }
  } catch {}
}

export async function seedCoreRecords() {
  await seedCapabilities();
  await seedV2();
  try {
    if (await base44.entities.AtlasMeta.get(MARK_ID)) return;
    if (!(await base44.entities.Goal.get(GOAL.id))) await base44.entities.Goal.create(GOAL);
    for (const [key, name, domain, description, level] of SKILLS) {
      const id = `skill_builtin_${key}`;
      if (await base44.entities.Skill.get(id)) continue;
      await base44.entities.Skill.create({
        id, name, domain, description, level,
        status: 'Active', evolution_stage: 'Novice', success_rate: 0, usage_count: 0, built_in: true,
      });
    }
    await base44.entities.AtlasMeta.create({ id: MARK_ID, seeded_at: new Date().toISOString() });
  } catch {}
}
