/**
 * ATLAS Network Access Intent Detector
 *
 * Detects when the user (or ATLAS herself) needs to connect to an external
 * API, application, or web service. Instead of silently connecting, ATLAS
 * prompts the user for permission (Allow/Dismiss). On approval, her in-built
 * browser opens to complete the authentication or handshake.
 *
 * Returns { action: 'request_net_access', url, label, description, service }
 * or null.
 */

// Common service → URL mapping for auth/login pages
const SERVICE_URLS = {
  google: 'https://accounts.google.com',
  github: 'https://github.com/login',
  gmail: 'https://accounts.google.com',
  twitter: 'https://twitter.com/login',
  x: 'https://x.com/login',
  facebook: 'https://facebook.com/login',
  instagram: 'https://instagram.com/accounts/login',
  linkedin: 'https://linkedin.com/login',
  reddit: 'https://reddit.com/login',
  youtube: 'https://accounts.google.com',
  spotify: 'https://accounts.spotify.com/en/login',
  twitch: 'https://passport.twitch.tv/login',
  tiktok: 'https://www.tiktok.com/login',
  pinterest: 'https://www.pinterest.com/login',
  discord: 'https://discord.com/login',
  slack: 'https://slack.com/signin',
  notion: 'https://www.notion.so/login',
  figma: 'https://www.figma.com/login',
  dropbox: 'https://www.dropbox.com/login',
  zoom: 'https://zoom.us/signin',
  netflix: 'https://www.netflix.com/login',
  amazon: 'https://www.amazon.com/ap/signin',
  apple: 'https://appleid.apple.com',
  microsoft: 'https://login.microsoftonline.com',
  outlook: 'https://login.microsoftonline.com',
  paypal: 'https://www.paypal.com/login',
  stripe: 'https://dashboard.stripe.com/login',
  openai: 'https://platform.openai.com/login',
  chatgpt: 'https://chat.openai.com/auth/login',
  huggingface: 'https://huggingface.co/login',
  vercel: 'https://vercel.com/login',
  netlify: 'https://app.netlify.com/login',
  supabase: 'https://supabase.com/dashboard',
  firebase: 'https://console.firebase.google.com',
  whatsapp: 'https://web.whatsapp.com',
  telegram: 'https://web.telegram.org',
};

export function detectNetAccessIntent(text) {
  if (!text || typeof text !== 'string') return null;
  const q = text.toLowerCase();

  // === CONNECT / LINK / AUTHENTICATE ===
  const connectPatterns = [
    /\b(connect\s+to|link\s+(?:my\s+)?|authenticate\s+with|auth\s+with|authorize\s+(?:with|on)|sign\s+in\s+to|sign\s+on\s+to|log\s+into|login\s+to|log\s+on\s+to)\b/,
    /\b(handshake\s+with|handshake\s+on|do\s+a\s+handshake)\b/,
    /\b(access\s+(?:the\s+)?(?:api|web\s*app|application|service|endpoint))\b/,
    /\b(connect\s+(?:my\s+)?(?:account|api|app|application|service))\b/,
    /\b(integrate\s+with|integrate\s+(?:my\s+)?)\b/,
    /\b(pair\s+with|pair\s+(?:my\s+)?)\b/,
    /\b(sync\s+with|sync\s+(?:my\s+)?)\b/,
  ];

  // === Check if any connect pattern matches ===
  const hasConnectIntent = connectPatterns.some(p => p.test(q));
  if (!hasConnectIntent) {
    // Also catch "I need to access [service] API" or "use the [X] API"
    if (/\b(use|access|call|query|hit)\s+(?:the\s+)?\w+\s+api\b/.test(q)) {
      // fall through to service extraction
    } else if (/\b(connect|link|auth|login|handshake|integrate|pair|sync)\b.*\b(api|app|application|service|account|web\s*app)\b/.test(q)) {
      // fall through
    } else {
      return null;
    }
  }

  // === Extract the target service ===
  let service = null;
  let url = null;

  // Check against known services
  for (const [name, serviceUrl] of Object.entries(SERVICE_URLS)) {
    const regex = new RegExp(`\\b${name.replace('.', '\\.')}\\b`, 'i');
    if (regex.test(q)) {
      service = name;
      url = serviceUrl;
      break;
    }
  }

  // If no known service, check for a URL in the text
  if (!url) {
    const urlMatch = text.match(/\b(https?:\/\/[^\s]+)/i);
    if (urlMatch) {
      url = urlMatch[1];
      service = extractDomainFromUrl(url);
    }
  }

  // If still no URL, check for a domain pattern
  if (!url) {
    const domainMatch = q.match(/\b([a-z0-9][-a-z0-9]+\.(?:com|org|net|io|co|ai|dev|app|xyz|me|cloud|tech))[\/\s]?/i);
    if (domainMatch) {
      url = `https://${domainMatch[1]}`;
      service = domainMatch[1];
    }
  }

  // If still nothing, check for "API" mentions — user wants to connect to a generic API
  if (!url && /\bapi\b/.test(q)) {
    // Extract the API name
    const apiMatch = q.match(/\b(\w+)\s+api\b/i);
    service = apiMatch ? `${apiMatch[1]} API` : 'external API';
    url = null; // No URL — ATLAS will ask the user for the endpoint
  }

  // If we found a service or URL, build the permission request
  if (service || url) {
    const label = service ? `Connect to ${service}` : 'Connect to external service';
    const description = url
      ? `ATLAS needs to connect to ${service || 'this service'} to complete your request. She'll open her in-built browser so you can authenticate and complete the handshake.`
      : `ATLAS needs to connect to ${service} to complete your request. She'll open her in-built browser so you can provide the API endpoint and complete the connection.`;

    return {
      action: 'request_net_access',
      url,
      service,
      label,
      description,
    };
  }

  return null;
}

function extractDomainFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}