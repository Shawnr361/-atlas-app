import { verifyEngine } from './_lib/verify.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false, error: 'POST only' });
  
  const { action, ...payload } = req.body || {};

  try {
    switch (action) {
      case 'check':
        return await handleCheck(payload, res);
      case 'validate':
        return await handleValidate(payload, res);
      default:
        return res.status(400).json({ success: false, error: `Unknown action: ${action}` });
    }
  } catch (e) {
    return res.status(200).json({ success: false, error: e.message || String(e) });
  }
}

async function handleCheck(payload, res) {
  const { code, context } = payload;
  if (!code) return res.status(200).json({ success: false, error: 'code is required.' });
  
  const result = await verifyEngine({
    code,
    context: context || 'general',
  });

  return res.status(200).json({ success: true, verification: result });
}

async function handleValidate(payload, res) {
  const { input, type } = payload;
  if (!input) return res.status(200).json({ success: false, error: 'input is required.' });

  const validTypes = ['email', 'url', 'json', 'code'];
  const validateType = type && validTypes.includes(type) ? type : 'code';

  let valid = false;
  let error = null;

  try {
    if (validateType === 'email') {
      valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input);
      if (!valid) error = 'Invalid email format.';
    } else if (validateType === 'url') {
      new URL(input);
      valid = true;
    } else if (validateType === 'json') {
      JSON.parse(input);
      valid = true;
    } else if (validateType === 'code') {
      valid = true; // Basic syntax validation would go here
    }
  } catch (e) {
    valid = false;
    error = e.message;
  }

  return res.status(200).json({
    success: true,
    type: validateType,
    valid,
    error: error || null,
  });
}