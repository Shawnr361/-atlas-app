import { useCallback } from 'react';

/**
 * Extracted permission approval/denial handlers for PersistentOrb.
 * Keeps PersistentOrb.jsx under the line limit.
 */
export function usePermissionHandlers({
  permissionRequest, setPermissionRequest, setShowSettings, setThinkingSteps,
  setBrowserState, setResponse, setVizType, setUserMessage, setShowMicPrompt,
  setMicReady, setShowCamera, speak,
}) {
  const handlePermissionApprove = useCallback(() => {
    const req = permissionRequest;

    if (req?.action) {
      try {
        switch (req.action) {
          case 'fullscreen':
            document.documentElement.requestFullscreen?.();
            break;
          case 'exit_fullscreen':
            document.exitFullscreen?.();
            break;
          case 'close_tab':
            window.close();
            break;
          case 'new_tab':
            window.open('', '_blank');
            break;
          case 'go_back':
            window.history.back();
            break;
          case 'go_forward':
            window.history.forward();
            break;
          case 'print':
            window.print();
            break;
          case 'scroll': {
            const dir = req.scrollDirection;
            if (dir === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
            else if (dir === 'bottom') window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
            else if (dir === 'down') window.scrollBy({ top: window.innerHeight * 0.8, behavior: 'smooth' });
            else window.scrollBy({ top: -window.innerHeight * 0.8, behavior: 'smooth' });
            break;
          }
          case 'request_net_access':
            if (req.url) {
              setShowSettings(false);
              setThinkingSteps(['Opening in-built browser for connection...']);
              setBrowserState({ url: req.url, label: req.service || 'External Service' });
              const connectMsg = `Opening ${req.service || 'the service'} in my in-built browser. You can authenticate and complete the connection right here — I'm watching with you.`;
              setResponse(connectMsg);
              setVizType('expressive');
              speak(connectMsg);
            } else {
              const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(req.service + ' login API connect')}`;
              setShowSettings(false);
              setThinkingSteps(['Searching for service connection...']);
              setBrowserState({ url: searchUrl, label: req.service || 'External Service' });
              const searchMsg = `I need to find the connection page for ${req.service || 'that service'}. I've opened my in-built browser with a search — find the right page and authenticate there.`;
              setResponse(searchMsg);
              setVizType('expressive');
              speak(searchMsg);
            }
            break;
          case 'request_mic':
            navigator.mediaDevices?.getUserMedia({ audio: true })
              .then((stream) => {
                stream.getTracks().forEach((t) => t.stop());
                setShowMicPrompt(false);
                setMicReady(true);
              })
              .catch(() => {
                setShowMicPrompt(true);
              });
            break;
          case 'request_camera':
            navigator.mediaDevices?.getUserMedia({ video: true })
              .then((stream) => {
                stream.getTracks().forEach((t) => t.stop());
                setShowCamera(true);
                setThinkingSteps(['Opening camera...']);
                const msg2 = "Camera active. Point at something and tap to capture — I'll identify and research what I see.";
                setResponse(msg2);
                speak(msg2);
              })
              .catch(() => {
                const failMsg = "I couldn't access your camera — the browser blocked it. Please allow camera access in your browser settings.";
                setResponse(failMsg);
                speak(failMsg);
              });
            break;
          case 'request_battery':
            (navigator.getBattery ? navigator.getBattery() : Promise.resolve(null))
              .then((bat) => {
                const msg = bat
                  ? `Your device is at ${Math.round(bat.level * 100)}%${bat.charging ? ' and charging' : ''}.`
                  : "This browser doesn't expose battery status, so I can't read it on this device.";
                setResponse(msg);
                speak(msg);
              })
              .catch(() => {
                const failMsg = "I couldn't read your battery level on this device.";
                setResponse(failMsg);
                speak(failMsg);
              });
            break;
          case 'request_location':
            navigator.geolocation?.getCurrentPosition(
              (pos) => {
                const coords = `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
                const locMsg = `Your location is ${coords}.`;
                setResponse(locMsg);
                speak(locMsg);
              },
              () => {
                const failMsg = "I couldn't access your location — the browser blocked it.";
                setResponse(failMsg);
                speak(failMsg);
              }
            );
            break;
          default:
            break;
        }
      } catch (e) {
        // Non-blocking — the action failed but the prompt is dismissed
      }
      setPermissionRequest(null);
      setUserMessage('');
      setVizType('expressive');
      if (req.action !== 'request_camera' && req.action !== 'request_location' && req.action !== 'request_mic' && req.action !== 'request_battery') {
        const msg = `Done — ${req?.label || 'executed.'}`;
        setResponse(msg);
        speak(msg);
      }
      return;
    }

    if (req?.url) {
      if (/^(tel:|sms:|whatsapp:|instagram:|fb:|twitter:|youtube:|tg:|spotify:|maps:|mailto:|app-settings:|calculator:|calshow:|mobilenotes:|googlegmail:|itms-apps:|market:|clock:)/.test(req.url)) {
        window.location.href = req.url;
      } else {
        window.open(req.url, '_blank');
      }
    }
    setPermissionRequest(null);
    setUserMessage('');
    setVizType('expressive');
    const msg = `Done — ${req?.label || 'launched.'}`;
    setResponse(msg);
    speak(msg);
  }, [permissionRequest, speak, setShowSettings, setThinkingSteps, setBrowserState, setResponse, setVizType, setUserMessage, setPermissionRequest, setShowMicPrompt, setMicReady, setShowCamera]);

  const handlePermissionDeny = useCallback(() => {
    const wasMic = permissionRequest?.action === 'request_mic';
    const wasNet = permissionRequest?.action === 'request_net_access';
    const serviceName = permissionRequest?.service;
    setPermissionRequest(null);
    setShowMicPrompt(false);
    setUserMessage('');
    const msg = wasMic
      ? "Okay, I won't access your microphone. You can still type to me."
      : wasNet
      ? `Okay, I won't connect to ${serviceName || 'that service'}.`
      : permissionRequest?.action
      ? `Okay, I won't ${permissionRequest.label?.toLowerCase() || 'do that'}.`
      : "Okay, I won't open the browser.";
    setResponse(msg);
    speak(msg);
  }, [permissionRequest, speak, setPermissionRequest, setShowMicPrompt, setUserMessage, setResponse]);

  return { handlePermissionApprove, handlePermissionDeny };
}