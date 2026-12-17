/**
 * ATLAS Device Control — opens apps, makes calls, sends texts on the
 * user's phone via native URL schemes.
 *
 * What ATLAS CAN do (after user approval):
 * - Make phone calls (tel: scheme)
 * - Send text messages (sms: scheme)
 * - Launch native apps (whatsapp://, instagram://, etc.)
 *
 * What ATLAS CANNOT do (web app sandbox limitations):
 * - Close/kill apps (OS controls app lifecycle)
 * - Receive or intercept incoming calls (OS handles telephony)
 * - Control smart devices without dedicated API integrations per ecosystem
 */
export function detectDeviceControl(text) {
  if (!text || typeof text !== 'string') return null;
  const q = text.toLowerCase();

  // === OPERATE THE PHONE / OTHER APPS — not possible from a web app ===
  if (/\b(control|operate|take over|drive|tap|swipe|scroll|press buttons?)\b.*\b(my phone|the phone|my device|devices?|other apps?|my apps|apps on|screen)\b/.test(q) &&
      !/\b(open|launch|start)\b/.test(q)) {
    return {
      url: null,
      label: 'Operate the phone',
      description: null,
      message: "I can't tap, swipe or type inside other apps yet. I run as a web app, and phones only let a native app do that, through Android's accessibility access. What I can do now: open apps, start calls and texts, open websites, use your camera and read websites. Operating apps for you needs an Android companion app for me, which is a bigger build.",
    };
  }

  // === RECEIVE/ANSWER CALLS — not possible from a web app ===
  if (/\b(receive|answer|intercept)\s+(calls?|phone calls?|incoming)\b/.test(q) ||
      /\b(incoming calls?|call receiving)\b/.test(q)) {
    return {
      url: null,
      label: 'Receive calls',
      description: null,
      message: "I can't receive or intercept incoming calls — the phone's operating system handles telephony, and web apps are sandboxed from that. I can make outgoing calls (just say 'call' and the number), but answering incoming calls isn't something I can do.",
    };
  }

  // === CLOSE/KILL APPS — not possible from a web app ===
  if (/\b(close|kill|quit|exit|shut down|terminate)\s+(?:the\s+|my\s+|an?\s+)?(app|application|whatsapp|instagram|facebook|twitter|youtube|spotify|telegram|calculator|calendar|camera|maps|mail|gmail|chrome|safari|settings|notes|clock)\b/.test(q) &&
      !/\b(close (settings|browser|atlas))\b/.test(q)) {
    return {
      url: null,
      label: 'Close app',
      description: null,
      message: "I can't close or kill apps from here — the phone's operating system controls which apps stay open. You'll need to swipe up or use your phone's app switcher to close them manually. I can open apps, but closing them is outside my reach.",
    };
  }

  // === SMART DEVICES — needs dedicated integrations per ecosystem ===
  if (/\b(smart\s*(?:device|home|things|plug|bulb|light|thermostat|tv|speaker)|iot|home automation|connect to (?:my |the )?(?:smart|iot|home))\b/.test(q)) {
    return {
      url: null,
      label: 'Smart devices',
      description: null,
      message: "Connecting to smart devices requires a dedicated integration for each ecosystem — Philips Hue, Google Home, Alexa, SmartThings, etc. Each one has its own API and authentication. Tell me which smart device platform you use and I can look into building a specific connection for it.",
    };
  }

  // === PHONE CALLS — "call +234...", "call mom" ===
  if (/\b(call|phone|dial|ring)\s+/i.test(q)) {
    const numMatch = q.match(/\b(\+?\d[\d\s\-()]{6,})/);
    if (numMatch) {
      const number = numMatch[1].replace(/[\s\-()]/g, '');
      return {
        url: `tel:${number}`,
        label: `Call ${number}`,
        description: `ATLAS wants to make a phone call to ${number}.`,
        message: `I'll call ${number} — approve and your phone's dialer will open.`,
      };
    }
    const nameMatch = q.match(/\b(?:call|phone|dial|ring)\s+(.+)/);
    if (nameMatch) {
      const name = nameMatch[1].replace(/[.?!]$/, '').trim();
      return {
        url: null,
        label: `Call ${name}`,
        description: null,
        message: `I want to call ${name}, but I can't access your phone contacts from the browser — web apps are sandboxed from the contacts list. Say "call" followed by their phone number and I'll dial immediately.`,
      };
    }
  }

  // === TEXT MESSAGES — "text +234...", "send message to John" ===
  if (/\b(text|message|sms)\s+/i.test(q) && !/\b(text (box|field|input|editor))\b/.test(q)) {
    const numMatch = q.match(/\b(\+?\d[\d\s\-()]{6,})/);
    if (numMatch) {
      const number = numMatch[1].replace(/[\s\-()]/g, '');
      return {
        url: `sms:${number}`,
        label: `Text ${number}`,
        description: `ATLAS wants to open your messaging app to text ${number}.`,
        message: `I'll open your messaging app for ${number} — approve and you can type your message.`,
      };
    }
    const nameMatch = q.match(/\b(?:text|message|sms)\s+(.+)/);
    if (nameMatch) {
      const name = nameMatch[1].replace(/[.?!]$/, '').trim();
      return {
        url: null,
        label: `Text ${name}`,
        description: null,
        message: `I want to text ${name}, but I can't access your contacts from the browser. Say "text" followed by their phone number and I'll open your messaging app.`,
      };
    }
  }

  // === LOCATION — "where am I", "my location", "find my location"
  if (/\b(where am i|my location|find my location|what.?s my location|get my location|my coordinates)\b/.test(q)) {
    return {
      url: null, action: 'request_location',
      label: 'Location Access',
      description: 'ATLAS wants to access your location to tell you where you are.',
      message: "I need your location to answer that. Approve and I'll pinpoint you immediately.",
    };
  }

  // === DEVICE BATTERY — check battery status/level ===
  if (/\b(battery|battery level|battery percentage|how much battery|power level|power status)\b/.test(q)) {
    return {
      url: null, action: 'request_battery',
      label: 'Battery Status',
      description: 'ATLAS wants to check your device battery level and power status.',
      message: "I want to check your battery level — approve and I'll read your device power status.",
    };
  }

  // === COMPUTER CONTROL — browser-level actions ATLAS can perform
  // after user approval: fullscreen, close tab, go back/forward, new tab,
  // print, scroll. These work on desktop and mobile browsers. ===
  if (/\b(go\s+fullscreen|enter\s+fullscreen|fullscreen\s+mode|full\s+screen)\b/.test(q)) {
    return {
      url: null, action: 'fullscreen',
      label: 'Enter Fullscreen',
      description: 'ATLAS wants to enter fullscreen mode on your browser.',
      message: "I'll enter fullscreen mode — approve and your browser will expand.",
    };
  }
  if (/\b(exit\s+fullscreen|leave\s+fullscreen|exit\s+full\s+screen)\b/.test(q)) {
    return {
      url: null, action: 'exit_fullscreen',
      label: 'Exit Fullscreen',
      description: 'ATLAS wants to exit fullscreen mode.',
      message: "I'll exit fullscreen mode — approve and your browser will return to normal.",
    };
  }
  if (/\b(close|close this|close the)\s+(tab|window|browser|page)\b/.test(q)) {
    return {
      url: null, action: 'close_tab',
      label: 'Close Tab',
      description: 'ATLAS wants to close this browser tab.',
      message: "I'll close this tab — approve and it will close immediately.",
    };
  }
  if (/\b(open|start|launch)\s+(a\s+)?new\s+tab\b/.test(q)) {
    return {
      url: null, action: 'new_tab',
      label: 'New Tab',
      description: 'ATLAS wants to open a new browser tab.',
      message: "I'll open a new tab — approve and it will open immediately.",
    };
  }
  if (/\b(go\s+back|previous\s+page|navigate\s+back)\b/.test(q) && !/\b(to|in|on|from)\b/.test(q.replace(/\b(go\s+back|previous\s+page|navigate\s+back)\b/, ''))) {
    return {
      url: null, action: 'go_back',
      label: 'Go Back',
      description: 'ATLAS wants to navigate back in your browser history.',
      message: "Going back — approve and I'll navigate to the previous page.",
    };
  }
  if (/\b(go\s+forward|next\s+page|navigate\s+forward)\b/.test(q)) {
    return {
      url: null, action: 'go_forward',
      label: 'Go Forward',
      description: 'ATLAS wants to navigate forward in your browser history.',
      message: "Going forward — approve and I'll navigate to the next page.",
    };
  }
  if (/\b(print|print\s+this\s+page|print\s+the\s+page)\b/.test(q)) {
    return {
      url: null, action: 'print',
      label: 'Print Page',
      description: 'ATLAS wants to print this page.',
      message: "I'll open the print dialog — approve and you can print this page.",
    };
  }
  if (/\b(scroll\s+down|scroll\s+up|scroll\s+to\s+top|scroll\s+to\s+bottom)\b/.test(q)) {
    const direction = /top/.test(q) ? 'top' : /bottom/.test(q) ? 'bottom' : /down/.test(q) ? 'down' : 'up';
    return {
      url: null, action: 'scroll', scrollDirection: direction,
      label: `Scroll ${direction === 'top' ? 'to top' : direction === 'bottom' ? 'to bottom' : direction}`,
      description: `ATLAS wants to scroll ${direction} on this page.`,
      message: `Scrolling ${direction} — approve and I'll scroll the page.`,
    };
  }

  // === LAUNCH NATIVE APPS — "open the whatsapp app", "launch youtube on my phone" ===
  const appMatch = q.match(/\b(?:open|launch|start|run)\s+(?:the\s+|my\s+)?(whatsapp|instagram|facebook|twitter|x|youtube|telegram|spotify|maps|settings|camera|calculator|calendar|clock|notes|mail|gmail|chrome|safari|app store|play store)\s+(?:app|on (?:my|your) phone)\b/);
  if (appMatch) {
    const app = appMatch[1];
    const schemes = {
      whatsapp: { url: 'whatsapp://', label: 'WhatsApp' },
      instagram: { url: 'instagram://', label: 'Instagram' },
      facebook: { url: 'fb://', label: 'Facebook' },
      twitter: { url: 'twitter://', label: 'Twitter' },
      x: { url: 'twitter://', label: 'X' },
      youtube: { url: 'youtube://', label: 'YouTube' },
      telegram: { url: 'tg://', label: 'Telegram' },
      spotify: { url: 'spotify://', label: 'Spotify' },
      maps: { url: 'maps://', label: 'Maps' },
      settings: { url: 'app-settings:', label: 'Settings' },
      camera: { url: null, label: 'Camera' },
      calculator: { url: 'calculator://', label: 'Calculator' },
      calendar: { url: 'calshow://', label: 'Calendar' },
      clock: { url: 'clock://', label: 'Clock' },
      notes: { url: 'mobilenotes://', label: 'Notes' },
      mail: { url: 'mailto:', label: 'Mail' },
      gmail: { url: 'googlegmail://', label: 'Gmail' },
      chrome: { url: null, label: 'Chrome' },
      safari: { url: null, label: 'Safari' },
      'app store': { url: 'itms-apps://', label: 'App Store' },
      'play store': { url: 'market://', label: 'Play Store' },
    };
    const info = schemes[app];
    if (info) {
      if (!info.url) {
        return {
          url: null,
          label: info.label,
          description: null,
          message: `I can't launch ${info.label} directly — the operating system doesn't allow web apps to open it. You'll need to tap its icon on your home screen.`,
        };
      }
      return {
        url: info.url,
        label: info.label,
        description: `ATLAS wants to open ${info.label} on your phone.`,
        message: `Opening ${info.label} — approve and it'll launch on your phone.`,
      };
    }
  }

  return null;
}