// api/atlas-github-fetch.js — replaces the old Base44 "atlasGitHubFetch" function.
import { getFileContent, getReadme, isConfigured } from './_lib/github.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  if (!isConfigured()) {
    return res.status(200).json({ success: false, error: 'GITHUB_TOKEN / GITHUB_REPO are not set on the server.' });
  }
  try {
    const { message = '', mode = 'auto' } = req.body || {};

    if (mode === 'get_readme' || /readme/i.test(message)) {
      const content = await getReadme();
      return res.status(200).json({ success: true, mode: 'get_readme', response: content });
    }

    const pathMatch = message.match(/[\w./-]+\.\w+/);
    if (mode === 'get_file' || pathMatch) {
      const path = (pathMatch ? pathMatch[0] : '').replace(/^\/+/, '');
      if (!path) return res.status(200).json({ success: false, error: 'Could not identify a file path in the request.' });
      const { content } = await getFileContent(path);
      return res.status(200).json({ success: true, mode: 'get_file', response: content });
    }

    return res.status(200).json({ success: false, error: 'Say a filename or "readme" so I know what to fetch.' });
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}
