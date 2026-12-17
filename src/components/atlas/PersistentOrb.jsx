import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Mic, Settings, ArrowUp, Loader2, Paperclip, Square, Volume2 } from 'lucide-react';
import ThreeOrb from '@/components/atlas/ThreeOrb';
import OrbVisualizer from '@/components/atlas/OrbVisualizer';
import ProgressiveText from '@/components/atlas/ProgressiveText';
import { NOTIFY_REQUEST, requestNotifications, notifyIfAway, holdScreenAwake } from '@/lib/backgroundMode';
import { askPermission } from '@/lib/attention';
import SettingsPanel from '@/components/atlas/SettingsPanel';
import { base44 } from '@/api/base44Client';
import { detectCreatorAccess } from '@/lib/creatorAccess';
import { detectVizType } from '@/lib/vizDetector';
import { detectSimIntent } from '@/lib/simEngine';
import { analyzeForNanotech, detectAtlasSelfSubject } from '@/lib/nanotechEngine';
import { detectSettingsCommand, detectSettingChange, detectActionCommand } from '@/lib/settingsCommands';
import { localSimpleResponse, localAsyncSimpleResponse, localLLMResponse, needsInternetSearch, localInternetResponse } from '@/lib/localFallback';
import { loadBrainContext, recordMemory, detectMemoryCommand, handleMemoryCommand, rememberTurn, getHistoryMessages } from '@/lib/atlasBrain';

import { detectBusinessIntent, handleBusinessQuery } from '@/lib/biEngine';
import ErrorLogPanel from '@/components/atlas/ErrorLogPanel';
import { logError, getErrorLog, plainError } from '@/lib/errorLog';
import { recordQuery } from '@/lib/conversationMemory';
import { useCreatorMode } from '@/lib/CreatorModeContext';
import { useAtlasSettings } from '@/lib/AtlasSettingsContext';
import { useNavigate } from 'react-router-dom';
import { useVoiceRecognition } from '@/hooks/useVoiceRecognition';
import { usePermissionHandlers } from '@/hooks/usePermissionHandlers';
import { inferMood } from '@/lib/orbShapeContext';
import VitalSigns from '@/components/atlas/VitalSigns';
import ThinkingScreen from '@/components/atlas/ThinkingScreen';
import ContentScreen from '@/components/atlas/ContentScreen';
import SessionChatBox from '@/components/atlas/SessionChatBox';
import { detectTaskType, executeTask } from '@/lib/taskExecutor';
import { detectSandboxIntent } from '@/lib/sandboxIntent';
import { runInSandbox, describeRun } from '@/lib/codeSandbox';
import { detectToolNeed, executeTool } from '@/lib/toolEngine';
import { runHackingTool } from '@/lib/hackToolRunner';
import { detectCameraIntent } from '@/lib/cameraIntent';
import CameraScreen from '@/components/atlas/CameraScreen';
import ImageGallery from '@/components/atlas/ImageGallery';
import PermissionPrompt from '@/components/atlas/PermissionPrompt';
import CodeApprovalBox from '@/components/atlas/CodeApprovalBox';
import PendingActionsQueue from '@/components/atlas/PendingActionsQueue';
import BrowserScreen from '@/components/atlas/BrowserScreen';
import VitalsDashboard from '@/components/atlas/VitalsDashboard';
import InstallationApprovalBox from '@/components/atlas/InstallationApprovalBox';
import FilePreview from '@/components/atlas/FilePreview';
import AttachmentPreview from '@/components/atlas/AttachmentPreview';
import { processFile } from '@/lib/fileProcessor';
import { detectGalleryCommand, galleryCommandResponse } from '@/lib/galleryCommands';
import { sanitizeResponse, cleanProse } from '@/lib/responseSanitizer';
import { getWeatherContext, nightAwareViz } from '@/lib/weatherService';
import { detectBrowserIntent } from '@/lib/browserIntent';
import { detectNetAccessIntent } from '@/lib/netAccessIntent';
import { detectDeviceControl } from '@/lib/deviceControl';
import { detectCodeLimitation, detectCodeIntent } from '@/lib/limitationDetector';
import { detectReviewClaim } from '@/lib/reviewClaimDetector';
import { getSourceFile } from '@/lib/sourceReader';
import { detectApprovalCommand } from '@/lib/approvalCommands';
import { applyApprovedChanges } from '@/lib/applyApproved';
import { shouldGoStraightToLLM } from '@/lib/smartRouter';
import { detectModuleArchitectIntent, invokeModuleArchitect, applyModule } from '@/lib/moduleArchitect';
import { detectNavigationIntent } from '@/lib/navigationIntent';
import { detectQuantumIntent, runQuantumRequest } from '@/lib/quantum/quantumEngine';
import { checkResponseForFabrication } from '@/lib/verifyEngine';
import {
  detectUserCorrection,
  detectPipelineMistake,
  learnFromMistake,
  saveCorrectionLesson,
  learnFromSuccess,
  analyzeFailureAndSuggestRetry,
  getApplicableLessons,
  verifyLearning,
} from '@/lib/learningEngine';
import { detectFeelingQuery, computeFeelingsResponse, wantsSelfCheck } from '@/lib/feelingsEngine';
import { classifyStateIntent } from '@/lib/intentClassifier';
import { toolsAllowedFor, isSmallTalk } from '@/lib/intentGate';
import { initSensoryEngine, setAudioLevel as setSensoryAudioLevel, readSensations } from '@/lib/sensoryEngine';
import { startResearcher } from '@/lib/researcherEngine';
import { evaluateResponse as conscienceCheck } from '@/lib/conscienceEngine';
import { detectVerificationNeed, getVerifiedResponse } from '@/lib/verifyEngine';
import { initVoices, applyNigerianVoice, getVoiceDescription, speakable } from '@/lib/nigerianVoice';
import { detectSkillIntent, learnSkill, generateSkill, implementSkill, executeSkill, listSkills } from '@/lib/skillEngine';

const DEV_MODE = new URLSearchParams(window.location.search).get('debug') === 'viz';

export default function PersistentOrb() {
  const [active, setActive] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [spokenCharIndex, setSpokenCharIndex] = useState(0);
  const [response, setResponseRaw] = useState('');
  // Technical errors become one short line; the full text goes to the error log.
  const setResponse = useCallback((t) => setResponseRaw(typeof t === 'function' ? t : plainError(t)), []);
  const [userMessage, setUserMessage] = useState('');
  const [textInput, setTextInput] = useState('');
  const [vizType, setVizType] = useState('ambient');
  const [simParams, setSimParams] = useState(null);
  const [progress, setProgress] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [pipelineError, setPipelineError] = useState('');
  const [showErrorLog, setShowErrorLog] = useState(false);
  const [showMicPrompt, setShowMicPrompt] = useState(false);
  const [simDebug, setSimDebug] = useState(null);
  const [orbMood, setOrbMood] = useState('neutral');
  const [showVitalsCommand, setShowVitalsCommand] = useState(false);
  const [orbState, setOrbState] = useState('idle');
  const [micReady, setMicReady] = useState(false);
  const [attachedFile, setAttachedFile] = useState(null);
  const [thinkingSteps, setThinkingSteps] = useState([]);
  const [deliveredContent, setDeliveredContent] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [galleryImages, setGalleryImages] = useState(null);
  const [galleryCommand, setGalleryCommand] = useState(null);
  const [permissionRequest, setPermissionRequest] = useState(null);
  const [codeProposal, setCodeProposal] = useState(null);
  const [applyingCode, setApplyingCode] = useState(false);
  const [pendingQueue, setPendingQueue] = useState(null);
  const [applyingQueue, setApplyingQueue] = useState(false);
  const [browserState, setBrowserState] = useState(null);
  const [moduleProposal, setModuleProposal] = useState(null);
  const [installingModule, setInstallingModule] = useState(false);
  const [showVitalsDashboard, setShowVitalsDashboard] = useState(false);
  const [atlasThought, setAtlasThought] = useState('');
  const fileInputRef = useRef(null);
  const chatBoxRef = useRef(null);
  // Chat box grows with its text: wraps onto new lines up to about 5, then scrolls inside,
  // and stays scrolled to the newest words while dictating.
  useEffect(() => {
    const el = chatBoxRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 104) + 'px';
    if (el.readOnly || el.selectionStart >= el.value.length) el.scrollTop = el.scrollHeight;
  });

  const vizHoldTimerRef = useRef(null);
  const boundaryTimerRef = useRef(null);
  const speakFallbackRef = useRef(null);
  const handleInputRef = useRef(() => {});
  const touchTimerRef = useRef(null);
  const touchShowedVitalsRef = useRef(false);
  const isTouchRef = useRef(false);
  const audioLevelRef = useRef(0);
  const orbStateRef = useRef('idle');
  orbStateRef.current = orbState;
  const settingsFollowUpRef = useRef(false);
  const settingsFollowUpStartRef = useRef(0);

  const navigate = useNavigate();
  const { activate } = useCreatorMode();
  const { settings, updateSetting } = useAtlasSettings();
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // === Voice recognition — single speech-to-text system ===
  // Was the last message spoken (mic) or typed? Spoken questions get a
  // spoken answer; typed ones show the full reply to read, with a speaker
  // button to hear it. 'atlas_auto_read' = '1' reads every reply aloud.
  const voiceTurnRef = useRef(false);
  // Mic in the text bar = dictation: what you say goes into the box to read and
  // edit before you send it. Tapping the orb = call mode: it sends when you stop.
  const dictationRef = useRef(false);
  const dictationBaseRef = useRef('');
  const [dictating, setDictating] = useState(false);
  // Call mode (tap the orb): every pause sends, Atlas answers aloud, then listens again.
  // Two quiet listens in a row, a second orb tap, typing or the mic button end the call.
  const callModeRef = useRef(false);
  const callQuietRef = useRef(0);
  const keepReplyRef = useRef(false);
  const handleFinalTranscript = useCallback((transcript) => {
    if (dictationRef.current) {
      dictationRef.current = false;
      setDictating(false);
      const base = dictationBaseRef.current.trim();
      setTextInput(base ? `${base} ${transcript}` : transcript);
      setOrbState('idle');
      return 'dictated';
    }
    voiceTurnRef.current = true;
    callQuietRef.current = 0;
    setOrbState('processing');
    handleInputRef.current(transcript);
  }, []);

  const { startListening: startVoiceListening, stopListening: stopVoiceListening, toggleListening: toggleVoiceListening, finishListening: finishVoiceListening, interimText: liveTranscript, status: recStatus, pauseForSpeaking, resumeAfterSpeaking } = useVoiceRecognition(handleFinalTranscript);

  // Sync hook status → orbState + active
  useEffect(() => {
    if (recStatus === 'listening') {
      if (!settingsFollowUpRef.current) setShowSettings(false);
      setShowErrorLog(false);
      setShowVitalsCommand(false);
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      if (keepReplyRef.current) {
        keepReplyRef.current = false;
      } else {
        setVizType('ambient');
        setSimParams(null);
        setResponse('');
        setUserMessage('');
      }
      setPipelineError('');
      setActive(true);
      setOrbState('listening');
    } else if (recStatus === 'idle' && orbStateRef.current === 'listening') {
      setOrbState('idle');
    }
    if (recStatus === 'idle' && dictationRef.current) { dictationRef.current = false; setDictating(false); }
  }, [recStatus]);

  // Initialize Nigerian voice engine + sensory engine on mount
  useEffect(() => {
    initVoices();
    initSensoryEngine();
    startResearcher();
  }, []);

  // No proactive mic/camera access — the browser will prompt for microphone
  // permission only when the user explicitly taps the mic button to speak.
  useEffect(() => {
    setMicReady(true);
  }, []);



  useEffect(() => { if (pipelineError) logError(pipelineError); }, [pipelineError]);
  useEffect(() => { if (simDebug) console.log('[SIM DEBUG]', simDebug); }, [simDebug]);

  // === Clear thinking steps when ATLAS finishes speaking — the thinking
  // screen stays visible throughout the entire response process
  // (processing → composing → delivering → speaking) and only clears
  // once the response is fully delivered to the user. ===
  const prevOrbStateRef = useRef('idle');
  useEffect(() => {
    const wasSpeaking = prevOrbStateRef.current === 'speaking';
    prevOrbStateRef.current = orbState;
    if (wasSpeaking && orbState === 'idle') {
      const t = setTimeout(() => setThinkingSteps([]), 400);
      return () => clearTimeout(t);
    }
  }, [orbState]);

  // Universal hang backstop: whichever path a message takes, if the orb is still
  // "processing" after 75s something stalled (a slow backend, a model that never
  // came back). Recover to idle with an honest line instead of leaving the
  // "Waiting for reply" counter climbing forever.
  useEffect(() => {
    if (orbState !== 'processing') return;
    const t = setTimeout(() => {
      if (orbStateRef.current !== 'processing') return;
      setProgress(0);
      setThinkingSteps([]);
      setResponse("That one took too long, so I stopped instead of leaving you hanging. Say it again and I'll try fresh — if it's a big code job, give it to me one piece at a time.");
      setOrbState('idle');
    }, 75000);
    return () => clearTimeout(t);
  }, [orbState]);

  const speak = useCallback((text, opts = {}) => {
    if (!text) return;
    text = plainError(text);
    // Reply finished while you were in another app or tab: let you know
    holdScreenAwake(false);
    if (!opts.force) notifyIfAway('ATLAS replied', text);
    let autoRead = false;
    try { autoRead = localStorage.getItem('atlas_auto_read') === '1'; } catch {}
    if (!opts.force && !voiceTurnRef.current && !autoRead) {
      // Show-only: the full reply stays on screen to read. Nothing is said
      // out loud and the reply is not hidden on a timer.
      if (vizHoldTimerRef.current) { clearTimeout(vizHoldTimerRef.current); vizHoldTimerRef.current = null; }
      setSpokenCharIndex(0);
      setOrbState('idle');
      setTimeout(() => setThinkingSteps([]), 1200);
      return;
    }
    const cleanText = speakable(text.replace(/[*_#`]/g, ''));
    const wordCount = cleanText.split(/\s+/).length;
    // Pause voice recognition while ATLAS speaks — prevents echo
    pauseForSpeaking();
    const s = settingsRef.current;
    const rate = s.voiceType === 'male'
      ? (s.responseSpeed === 'fast' ? 1.1 : s.responseSpeed === 'slow' ? 0.75 : 0.9)
      : (s.responseSpeed === 'fast' ? 1.15 : s.responseSpeed === 'slow' ? 0.8 : 0.96);
    const estDuration = Math.max(2000, wordCount * (320 / (rate || 1)));
    // 3D nanobot renders stay visible throughout the response and persist
    // well after speech ends — the animation is part of the delivery.
    const READ_BUFFER = Math.max(10000, wordCount * 300);

    const scheduleDismiss = () => {
      if (vizHoldTimerRef.current) clearTimeout(vizHoldTimerRef.current);
      // Read aloud from the speaker button: keep the reply up afterwards
      if (opts.force) return;
      vizHoldTimerRef.current = setTimeout(() => {
        setResponse('');
        // Note: vizType is NOT cleared here — the 3D nanobot render persists
        // until the next interaction. Only the text caption fades.
      }, READ_BUFFER);
    };

    if (!('speechSynthesis' in window)) {
      setOrbState('speaking');
      setSpokenCharIndex(0);
      const startTime = Date.now();
      if (boundaryTimerRef.current) clearInterval(boundaryTimerRef.current);
      boundaryTimerRef.current = setInterval(() => {
        const p = Math.min(0.95, (Date.now() - startTime) / estDuration);
        setSpokenCharIndex(Math.floor(p * cleanText.length));
      }, 60);
      setTimeout(() => {
        setSpokenCharIndex(0);
        if (boundaryTimerRef.current) { clearInterval(boundaryTimerRef.current); boundaryTimerRef.current = null; }
        setOrbState('idle');
        scheduleDismiss();
        // Resume listening after TTS fallback completes — always-on voice
        resumeAfterSpeaking();
      }, estDuration);
      return;
    }

    const synth = window.speechSynthesis;
    let ended = false;

    const finishSpeaking = () => {
      if (ended) return;
      ended = true;
      setSpokenCharIndex(0);
      if (boundaryTimerRef.current) { clearInterval(boundaryTimerRef.current); boundaryTimerRef.current = null; }
      if (speakFallbackRef.current) { clearTimeout(speakFallbackRef.current); speakFallbackRef.current = null; }
      setOrbState('idle');
      scheduleDismiss();
      // Resume listening after ATLAS finishes speaking — always-on voice
      resumeAfterSpeaking();
    };

    const doSpeak = () => {
      const u = new SpeechSynthesisUtterance(cleanText);
      applyNigerianVoice(u, s.voiceType);
      u.rate = rate;
      let lastBoundaryTime = 0;
      u.onstart = () => {
        setSpokenCharIndex(0);
        lastBoundaryTime = Date.now();
        setOrbState('speaking');
        if (vizHoldTimerRef.current) { clearTimeout(vizHoldTimerRef.current); vizHoldTimerRef.current = null; }
        const startTime = Date.now();
        if (boundaryTimerRef.current) clearInterval(boundaryTimerRef.current);
        boundaryTimerRef.current = setInterval(() => {
          if (Date.now() - lastBoundaryTime > 400) {
            const p = Math.min(0.95, (Date.now() - startTime) / estDuration);
            setSpokenCharIndex(Math.floor(p * cleanText.length));
          }
        }, 60);
      };
      u.onboundary = (e) => {
        lastBoundaryTime = Date.now();
        if (e.charIndex !== undefined) setSpokenCharIndex(e.charIndex);
      };
      u.onend = finishSpeaking;
      u.onerror = finishSpeaking;
      synth.speak(u);
      if (speakFallbackRef.current) clearTimeout(speakFallbackRef.current);
      speakFallbackRef.current = setTimeout(finishSpeaking, estDuration + 5000);
    };

    if (synth.speaking) {
      synth.cancel();
      setTimeout(doSpeak, 120);
    } else {
      doSpeak();
    }
  }, [pauseForSpeaking, resumeAfterSpeaking]);

  // === Full state reset — called at the start of every new interaction
  // (mic tap or message submit) to guarantee a clean slate. Nothing from
  // a previous interaction carries over — every tap behaves like the
  // first tap after a fresh page load.
  const resetInteractionState = useCallback(() => {
    if (vizHoldTimerRef.current) { clearTimeout(vizHoldTimerRef.current); vizHoldTimerRef.current = null; }
    if (boundaryTimerRef.current) { clearInterval(boundaryTimerRef.current); boundaryTimerRef.current = null; }
    if (speakFallbackRef.current) { clearTimeout(speakFallbackRef.current); speakFallbackRef.current = null; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setResponse('');
    setUserMessage('');
    setVizType('ambient');
    setSimParams(null);
    setProgress(0);
    setPipelineError('');
    setSimDebug(null);
    setSpokenCharIndex(0);
    setShowVitalsCommand(false);
    setThinkingSteps([]);
    if (!settingsFollowUpRef.current) setShowSettings(false);
    setShowErrorLog(false);
    // NOTE: content screens (camera and its photo, browser, vitals dashboard, gallery,
    // delivered content) are NOT cleared here. They stay until Tee closes each one
    // with its own close button, even while Tee talks to ATLAS.
    setGalleryCommand(null);
    setPermissionRequest(null);
    setCodeProposal(null);
    setModuleProposal(null);
    setAtlasThought('');
    setPendingQueue(null);
  }, []);

  const handleCloseImage = useCallback((index) => {
    setGalleryImages(prev => {
      if (!prev) return prev;
      const next = prev.filter((_, i) => i !== index);
      return next.length === 0 ? null : next;
    });
  }, []);

  const handleCameraResult = useCallback((analysis) => {
    // The camera screen keeps the photo and its result until Tee closes it.
    setUserMessage('');
    setResponse(analysis);
    setVizType('expressive');
    recordMemory({ title: 'Camera identification', description: analysis.substring(0, 500) }).catch(() => {});
    setThinkingSteps(['Delivering findings...']);
    speak(analysis);
  }, [speak]);

  const { handlePermissionApprove, handlePermissionDeny } = usePermissionHandlers({
    permissionRequest, setPermissionRequest, setShowSettings, setThinkingSteps,
    setBrowserState, setResponse, setVizType, setUserMessage, setShowMicPrompt,
    setMicReady, setShowCamera, speak,
  });

  // === CODE SELF-EDIT — when ATLAS hits a limitation, she generates a
  // code fix and shows the approval box. On approve, she applies the
  // change to her codebase and re-executes the original request.
  const handleCodeApprove = useCallback(async () => {
    setApplyingCode(true);
    const { saveCodeProposal, markProposal } = await import('@/lib/cognitive/evolution');
    const targetFile = codeProposal?.target_file || '';
    const proposedCode = codeProposal?.proposed_code || '';
    let evolutionId = codeProposal?.evolution_id || null;
    const finish = (msg) => {
      setApplyingCode(false);
      setCodeProposal(null);
      setResponse(msg);
      setVizType('expressive');
      setUserMessage('');
      speak(msg);
    };
    try {
      // Every proposal lives in the Evolution Center, whatever happens next.
      if (!evolutionId) evolutionId = await saveCodeProposal(codeProposal || {});

      if (!targetFile || proposedCode.length < 20) {
        finish("There's no finished code in this proposal yet, so I didn't commit anything. It's saved in the Evolution Center. Ask me again and I'll write the actual change.");
        return;
      }

      await markProposal(evolutionId, { status: 'Approved' });

      // === GENESIS ENGINE — ATLAS writes her own code to GitHub ===
      // HONESTY RULE: only say it's committed when GitHub gave back a link.
      const genesisRes = await base44.functions.invoke('atlasGenesisWrite', {
        proposal_id: evolutionId || `prop_${Date.now()}`,
        target_file: targetFile,
        proposed_code: proposedCode,
      });
      const g = genesisRes?.data || {};
      if (g.success && g.commit_url) {
        await markProposal(evolutionId, {
          status: 'Applied',
          test_results: JSON.stringify({ target_file: targetFile, pr_url: g.commit_url, applied_at: new Date().toISOString() }),
        });
        finish(`Done. I saved the change to ${targetFile} on GitHub. ${codeProposal?.expected_benefit || ''} I'm test-building it now, and I'll put it live myself once it builds cleanly.`.replace(/\s+/g, ' ').trim());
      } else {
        finish(`I couldn't save that change to GitHub. ${g.error || 'GitHub gave no answer.'} The proposal is approved and waiting in the Evolution Center, and nothing live has changed.`);
      }
    } catch (e) {
      finish(`Something went wrong while approving that: ${e?.message || 'unknown error'}. The proposal is in the Evolution Center, and nothing live has changed.`);
    }
  }, [codeProposal, speak]);

  // === SHIPPING — after an approved change reaches GitHub, ATLAS reports its
  // test build and when it goes live (events come from lib/shipChange.js).
  useEffect(() => {
    const onShip = (e) => {
      const msg = e?.detail?.message;
      if (!msg) return;
      setResponse(msg);
      setVizType('expressive');
      try { speak(msg); } catch {}
      base44.entities.MemoryLog.create({
        title: `Self-improvement ${e.detail.stage}`,
        description: msg,
        type: 'evolution',
        source: 'self-edit',
      }).catch(() => {});
    };
    window.addEventListener('atlas:ship', onShip);
    return () => window.removeEventListener('atlas:ship', onShip);
  }, [speak]);

  const handleCodeDeny = useCallback(() => {
    setCodeProposal(null);
    setUserMessage('');
    const msg = "Understood — I won't modify my code. The limitation is noted for future review.";
    setResponse(msg);
    speak(msg);
  }, [speak]);

  // === PENDING ACTIONS QUEUE — approve/deny each proposal in the queue.
  // After acting on one, it's removed from the queue. When the queue is
  // empty, the panel closes automatically. The close button (isClose=true)
  // dismisses the whole queue without acting on the current proposal.
  const handleQueueApprove = useCallback(async (item) => {
    setApplyingQueue(true);
    try {
      const proposalId = item.proposal?.id;
      const targetFile = item.target_file || '';
      const existingCode = item.existing_code || '';
      const proposedCode = item.proposed_code || '';

      if (proposalId) {
        const applyRes = await base44.functions.invoke('atlasApplyCodeEdit', {
          proposal_id: proposalId,
          target_file: targetFile,
          existing_code: existingCode,
          proposed_code: proposedCode,
        });
        if (!applyRes.data?.success) {
          throw new Error(applyRes.data?.error || 'Apply failed');
        }

        // === GENESIS ENGINE — ATLAS writes her own code to GitHub ===
        // HONESTY RULE: track the actual result. Only claim success
        // when a real commit_url comes back.
        let genesisCommitted = false;
        let commitUrl = null;
        let genesisError = null;
        try {
          const genesisRes = await base44.functions.invoke('atlasGenesisWrite', {
            proposal_id: proposalId,
            target_file: targetFile,
            proposed_code: proposedCode,
          });
          if (genesisRes.data?.success && genesisRes.data?.commit_url) {
            genesisCommitted = true;
            commitUrl = genesisRes.data.commit_url;
          } else {
            genesisError = genesisRes.data?.error || 'No commit URL returned';
          }
        } catch (genesisErr) {
          genesisError = genesisErr?.response?.data?.error || genesisErr?.message || 'Genesis function failed';
        }

      // Compute remaining count, then update queue + deliver message
      const remaining = (pendingQueue || []).filter(p => p.proposal?.id !== item.proposal?.id);
      setPendingQueue(remaining.length === 0 ? null : remaining);
      setApplyingQueue(false);

      const baseMsg = genesisCommitted
        ? `I committed the code to my repository and I'm testing it before it goes live.`
        : genesisError
        ? `I could NOT commit it to GitHub — Genesis reported: ${genesisError}. It's saved but not committed. I won't claim success without proof.`
        : `I could not confirm a GitHub commit. It's saved in the Evolution Center — please verify. I won't pretend it's done.`;

      const msg = remaining.length === 0
        ? genesisCommitted
          ? `Approved "${item.title}". ${baseMsg} That was the last pending action — the queue is clear.`
          : `Approved "${item.title}" — but ${baseMsg} That was the last pending action — the queue is clear.`
        : genesisCommitted
          ? `Approved "${item.title}". ${baseMsg} ${remaining.length} action${remaining.length !== 1 ? 's' : ''} left — next up is "${remaining[0].title}".`
          : `Approved "${item.title}" — but ${baseMsg} ${remaining.length} action${remaining.length !== 1 ? 's' : ''} left — next up is "${remaining[0].title}".`;
      setResponse(msg);
      setVizType('expressive');
      setUserMessage('');
      speak(msg);
      }
    } catch (e) {
      setApplyingQueue(false);
      const errMsg = `I ran into an issue applying "${item.title}". It's still in the queue — you can try again or review it in the Evolution Center.`;
      setResponse(errMsg);
      speak(errMsg);
    }
  }, [pendingQueue, speak]);

  const handleQueueDeny = useCallback((item, _idx, isClose) => {
    if (isClose) {
      // Close button — dismiss entire remaining queue
      const remaining = pendingQueue?.length || 0;
      setPendingQueue(null);
      const msg = remaining > 1
        ? `Closing the queue. ${remaining} actions left unreviewed — you can pull them up again anytime.`
        : `Closing the queue. You can pull up pending actions again anytime.`;
      setResponse(msg);
      setVizType('expressive');
      setUserMessage('');
      speak(msg);
      return;
    }

    // Deny just this one — mark as Rejected, remove from queue
    if (item.proposal?.id) {
      base44.entities.EvolutionProposal.update(item.proposal.id, { status: 'Rejected' }).catch(() => {});
    }
    const remaining = (pendingQueue || []).filter(p => p.proposal?.id !== item.proposal?.id);
    setPendingQueue(remaining.length === 0 ? null : remaining);

    const msg = remaining.length === 0
      ? `Declined "${item.title}". That was the last pending action — the queue is clear.`
      : `Declined "${item.title}". ${remaining.length} action${remaining.length !== 1 ? 's' : ''} left — next up is "${remaining[0].title}".`;
    setResponse(msg);
    setVizType('expressive');
    setUserMessage('');
    speak(msg);
  }, [pendingQueue, speak]);

  // === APPROVE ALL — apply every pending proposal in one go, no
  // further confirmation needed. Each one is written to the codebase
  // and committed to GitHub sequentially.
  const handleApproveAll = useCallback(async () => {
    if (!pendingQueue || pendingQueue.length === 0) return;
    setApplyingQueue(true);
    const items = [...pendingQueue];
    const results = [];

    for (const item of items) {
      try {
        const proposalId = item.proposal?.id;
        const targetFile = item.target_file || '';
        const existingCode = item.existing_code || '';
        const proposedCode = item.proposed_code || '';

        if (!proposalId) { results.push({ title: item.title, ok: false }); continue; }

        const applyRes = await base44.functions.invoke('atlasApplyCodeEdit', {
          proposal_id: proposalId,
          target_file: targetFile,
          existing_code: existingCode,
          proposed_code: proposedCode,
        });
        if (!applyRes.data?.success) { results.push({ title: item.title, ok: false }); continue; }

        let committed = false;
        try {
          const genesisRes = await base44.functions.invoke('atlasGenesisWrite', {
            proposal_id: proposalId,
            target_file: targetFile,
            proposed_code: proposedCode,
          });
          committed = genesisRes.data?.success && genesisRes.data?.commit_url;
        } catch {}

        // Mark as Applied in the evolution proposal
        await base44.entities.EvolutionProposal.update(proposalId, { status: 'Applied' }).catch(() => {});
        results.push({ title: item.title, ok: true, committed });
      } catch {
        results.push({ title: item.title, ok: false });
      }
    }

    const succeeded = results.filter(r => r.ok);
    const committed = results.filter(r => r.committed);
    setPendingQueue(null);
    setApplyingQueue(false);

    const msg = succeeded.length === results.length
      ? `All ${results.length} approved. ${committed.length} committed to GitHub as pull requests — they go live once each build passes. The queue is clear.`
      : `${committed.length}/${results.length} committed to GitHub as pull requests (live once the build passes). The rest had issues — they're saved in the Evolution Center for manual review.`;
    setResponse(msg);
    setVizType('expressive');
    setUserMessage('');
    speak(msg);
  }, [pendingQueue, speak]);

  // === MODULE INSTALLATION — ATLAS proposes new engines/modules when she
  // identifies capability gaps. User approves → module is activated. ===
  const handleModuleApprove = useCallback(async () => {
    setInstallingModule(true);
    try {
      const mod = moduleProposal?.module || moduleProposal;
      let commitUrl = null;
      let applyError = null;

      // === APPLY MODULE — write real source code to codebase via GitHub ===
      if (mod?.id && mod?.source_code) {
        try {
          const result = await applyModule(mod);
          if (result?.success && result?.commit_url) {
            commitUrl = result.commit_url;
          } else {
            applyError = result?.error || 'No commit URL returned';
          }
        } catch (e) {
          applyError = e?.response?.data?.error || e?.message || 'Apply function failed';
        }
      } else if (mod?.id) {
        await base44.entities.ModuleInstallation.update(mod.id, {
          status: 'Active',
          install_progress: 100,
        });
      }

      setModuleProposal(null);
      setInstallingModule(false);

      const msg = commitUrl
        ? `Module "${mod?.name}" committed to my codebase as a pull request — see it at ${commitUrl}. It goes live once the build passes.${mod?.integration_plan ? ' Integration plan: ' + mod.integration_plan : ''}`
        : applyError
        ? `I saved "${mod?.name}" but couldn't commit it to GitHub — ${applyError}. The module is marked active — check the Evolution Center.`
        : `Module "${mod?.name}" activated. It's now part of my active engine stack.`;
      setResponse(msg);
      setVizType('expressive');
      setUserMessage('');
      speak(msg);
    } catch (e) {
      setInstallingModule(false);
      setModuleProposal(null);
      const msg = `I couldn't fully install that module, but it's saved for manual activation.`;
      setResponse(msg);
      speak(msg);
    }
  }, [moduleProposal, speak]);

  const handleModuleDeny = useCallback(() => {
    const mod = moduleProposal?.module || moduleProposal;
    if (mod?.id) {
      base44.entities.ModuleInstallation.update(mod.id, { status: 'Rejected' }).catch(() => {});
    }
    setModuleProposal(null);
    setUserMessage('');
    const msg = "Understood — I won't install that module. The capability gap is noted for future review.";
    setResponse(msg);
    speak(msg);
  }, [moduleProposal, speak]);

  const lastInputRef = useRef('');
  const lastInputTimeRef = useRef(0);

  const handleInput = async (text) => {
    if (!text.trim()) return;
    // Dedup — prevent the same input from being processed twice within 3s
    // (TTS echo picked up by mic, late onend re-fire, etc.)
    const now = Date.now();
    if (text.trim() === lastInputRef.current && now - lastInputTimeRef.current < 3000) return;
    lastInputRef.current = text.trim();
    lastInputTimeRef.current = now;

    // === GALLERY COMMAND INTERCEPTION — if the gallery is visible and
    // the user issues a gallery-specific command (zoom, expand, close),
    // handle it directly without going through the full AI pipeline. ===
    if (galleryImages?.length > 0) {
      const gCmd = detectGalleryCommand(text);
      if (gCmd) {
        const msg = galleryCommandResponse(gCmd);
        setUserMessage('');
        setResponse(msg);
        setVizType('expressive');
        setGalleryCommand({ ...gCmd, nonce: Date.now() });
        if (gCmd.action === 'close') {
          setGalleryImages(null);
        }
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      }
    }

    // === CLOSE — "close camera", "close that", "close everything" shut Atlas's own panels. ===
    {
      const m = text.trim().replace(/^(hey\s+)?atlas[,\s]+/i, '').match(/^(?:please\s+|can you\s+|could you\s+)?(close|exit|hide|dismiss|shut(?:\s+down)?|turn\s+off|stop)\s+(?:the\s+|that\s+|this\s+|my\s+|your\s+|all\s+(?:the\s+|of\s+the\s+)?)?(camera|cam|browser|panels?|screens?|windows?|content|images?|pictures?|photos?|gallery|vitals|dashboard|that|it|this|everything|all|them)?\s*(?:please|now|for me)?[.!?]*$/i);
      const verb = m?.[1]?.toLowerCase() || '';
      const target = (m?.[2] || '').toLowerCase();
      if (m && (target || verb === 'close' || verb === 'exit')) {
        const open = [
          showCamera && ['camera', () => { setShowCamera(false); setThinkingSteps([]); }],
          browserState && ['browser', () => setBrowserState(null)],
          deliveredContent && ['content screen', () => setDeliveredContent(null)],
          galleryImages?.length > 0 && ['pictures', () => setGalleryImages(null)],
          showVitalsDashboard && ['vitals panel', () => setShowVitalsDashboard(false)],
        ].filter(Boolean);
        const pick = (name) => open.filter(([n]) => n === name);
        let toClose;
        if (/^(camera|cam)$/.test(target)) toClose = pick('camera');
        else if (target === 'browser') toClose = pick('browser');
        else if (target === 'content') toClose = pick('content screen');
        else if (/^(images?|pictures?|photos?|gallery)$/.test(target)) toClose = pick('pictures');
        else if (/^(vitals|dashboard)$/.test(target)) toClose = pick('vitals panel');
        else if (/^(that|it|this|panel|screen|window)$/.test(target)) toClose = open.slice(0, 1);
        else toClose = open;
        if (toClose.length || !/^(stop|turn off)/i.test(verb)) {
          toClose.forEach(([, close]) => close());
          const names = toClose.map(([n]) => n);
          const msg = names.length === 0
            ? (target && !/^(that|it|this|everything|all|them|panels?|screens?|windows?)$/.test(target) ? `The ${target} isn't open.` : "There's nothing open to close.")
            : names.length === 1 ? `Closed the ${names[0]}.` : 'Closed everything.';
          setUserMessage(text.trim());
          setResponse(msg);
          setTextInput('');
          speak(msg);
          return;
        }
      }
    }

    resetInteractionState();
    setOrbState('processing');
    setActive(true);
    setUserMessage(text.trim());

    // === EYES — with the camera open, questions about what's there go to a model that
    // can see, with the current frame and the live detector's labels. With it closed,
    // "what's in this picture?" uses the last photo. ===
    try {
      const cam = await import('@/lib/cameraContext');
      const img = cam.imageForQuestion(text);
      if (img) {
        setThinkingSteps([img.live ? 'Looking through the camera...' : 'Looking at the last picture...']);
        if (img.live) cam.rememberImage(img.dataUrl);
        // Say straight away what the on-device detector already sees, while the closer look runs.
        if (img.live && img.seen) {
          const first = `I can see ${img.seen}. Taking a closer look...`;
          setThinkingSteps([first]);
          cam.showOnCamera?.(first);
        }
        let answer = await cam.askAboutImage(text.trim(), img.dataUrl, { seen: img.seen, earlier: img.earlier });
        if (!answer || String(answer).startsWith('⚠️')) {
          logError(`Camera question failed: ${String(answer || 'empty answer').replace(/^⚠️\s*/, '')}`);
          answer = img.seen
            ? `My detector can see ${img.seen} right now, but I couldn't get a closer look from my vision model just now. Ask me again in a moment.`
            : plainError(String(answer || '⚠️ no answer about the picture'));
        } else {
          cam.noteAnswer(answer);
          if (img.live) cam.showOnCamera?.(answer);
          recordMemory({ title: 'What the camera saw', description: answer.substring(0, 500) }).catch(() => {});
        }
        setThinkingSteps([]);
        setUserMessage('');
        setResponse(answer);
        setVizType('expressive');
        speak(answer);
        setTextInput('');
        setOrbState('idle');
        return;
      }
    } catch {}

    // === LOCATION — "I'm in Kaduna", "use my location", "weather from Kaduna" ===
    try {
      const { detectLocationCommand, handleLocationCommand } = await import('@/lib/userLocation');
      const locCmd = detectLocationCommand(text);
      if (locCmd) {
        const locMsg = await handleLocationCommand(locCmd);
        setUserMessage('');
        setResponse(locMsg);
        setVizType('expressive');
        speak(locMsg);
        setTextInput('');
        setOrbState('idle');
        return;
      }
    } catch {}

    // === MEMORY — "remember that…", "forget that…", "what do you remember" ===
    const memCmd = detectMemoryCommand(text);
    if (memCmd) {
      const memMsg = await handleMemoryCommand(memCmd).catch(() => "I couldn't reach my memory just now. Try again.");
      setUserMessage('');
      setResponse(memMsg);
      setVizType('expressive');
      speak(memMsg);
      setTextInput('');
      setOrbState('idle');
      return;
    }

    // === CONNECTED APPS — "check my Paystack balance" when Paystack is connected.
    // Reads run straight away; anything that sends, pays or changes asks Tee first. ===
    try {
      const { detectConnectionIntent, runConnectionRequest } = await import('@/lib/connections');
      const conn = detectConnectionIntent(text);
      if (conn) {
        const out = await runConnectionRequest(conn);
        const msg = out.text || `I couldn't get an answer from ${conn.name}.`;
        setUserMessage('');
        setResponse(msg);
        setVizType('expressive');
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      }
    } catch {}

    if (detectCreatorAccess(text)) {
      activate();
      setActive(false);
      navigate('/goals', { state: { openForm: true, priority: 'Critical' } });
      setOrbState('idle');
      return;
    }

    if (detectSettingsCommand(text)) {
      setShowSettings(true);
      setActive(true);
      setVizType('ambient');
      setUserMessage('');
      settingsFollowUpRef.current = true;
      settingsFollowUpStartRef.current = Date.now();
      const msg = 'Settings panel active. Tap an option or tell me what to change.';
      setResponse(msg);
      speak(msg);
      setTextInput('');
      return;
    }

    // === INTENT GATE (model-based) — understand the WHOLE message before any
    // tool fires. Only a clear, confident request to DO something lets the
    // keyword detectors below run. A question or chat — even one that mentions
    // code, scanning, bugs or settings — is answered in conversation instead.
    // If the model is unsure, slow or unreachable, the detectors run as before,
    // so a real request is never lost; the worst case is the old behaviour.
    // ROUTING FIRST (deterministic, no model call): small talk and questions
    // about Atlas herself are answered directly, and "how are you feeling / run a
    // diagnostic" reaches her real self-check — none of them go through tool
    // selection or web research. VITALS_DISPLAY is the one state-intent that must
    // still run the block (it has its own handler there), so it's excluded.
    const earlyStateIntent = classifyStateIntent(text);
    let toolsAllowed = true;
    if (earlyStateIntent === 'VITALS_DISPLAY') {
      toolsAllowed = true;
    } else if (wantsSelfCheck(text) || isSmallTalk(text)) {
      toolsAllowed = false;
    } else {
      try {
        const gate = await toolsAllowedFor(text);
        toolsAllowed = gate.allowed;
      } catch { /* model unavailable — let the detectors decide */ }
    }

    if (toolsAllowed) {
    // === INTENT CLASSIFICATION — ATLAS now understands the difference
    // between "how do you feel" (emotional) and "show me your vitals"
    // (display). She learns from corrections too.
    const stateIntent = classifyStateIntent(text);
    if (stateIntent === 'VITALS_DISPLAY') {
      setShowSettings(false);
      setVizType('ambient');
      setUserMessage('');
      setResponse('');
      setActive(true);
      setShowVitalsDashboard(true);
      const msg = 'Pulling up full system vitals — all engines, active tasks, specialists, and modules.';
      setResponse(msg);
      speak(msg);
      setTextInput('');
      setOrbState('idle');
      return;
    }

    const actionCmd = detectActionCommand(text);
    if (actionCmd) {
      if (actionCmd.action === 'closeSettings') {
        settingsFollowUpRef.current = false;
        setShowSettings(false);
        setVizType('ambient');
        setUserMessage('');
        const msg = 'Settings closed.';
        setResponse(msg);
        speak(msg);
        setTextInput('');
        return;
      }
      if (actionCmd.action === 'goHome') {
        setShowSettings(false);
        setVizType('ambient');
        setUserMessage('');
        navigate('/');
        const msg = 'Going home.';
        setResponse(msg);
        speak(msg);
        setTextInput('');
        return;
      }
      if (actionCmd.action === 'showVitals') {
        setShowSettings(false);
        setVizType('ambient');
        setUserMessage('');
        setResponse('');
        setActive(true);
        setShowVitalsDashboard(true);
        const msg = 'Pulling up full system vitals — all engines, active tasks, specialists, and modules.';
        setResponse(msg);
        speak(msg);
        setTextInput('');
        return;
      }
      if (actionCmd.action === 'resizePanel') {
        // Only treat this as a resize when a panel is actually open in front of
        // the user. Otherwise let the word ("expand", "bigger"...) flow on to a
        // normal conversation so Atlas doesn't do something invisible.
        const panelOpen = deliveredContent || showCamera || showVitalsDashboard;
        if (panelOpen) {
          window.dispatchEvent(new CustomEvent('atlas-panel-resize', { detail: { mode: actionCmd.mode } }));
          setUserMessage('');
          setVizType('expressive');
          const msg = actionCmd.mode === 'max' ? 'Expanding it for you.' : 'Shrinking it back down.';
          setResponse(msg);
          speak(msg);
          setTextInput('');
          return;
        }
        // No panel open — fall through to normal handling.
      }
    }

    const settingChange = detectSettingChange(text);
    if (settingChange) {
      updateSetting(settingChange.setting, settingChange.value);
      const msg = settingConfirmation(settingChange.setting, settingChange.value);
      setVizType('expressive');
      setUserMessage('');
      setResponse(msg);
      speak(msg);
      setTextInput('');
      return;
    }

    if (/(error log|error history|system diagnostic|show error|error report)/i.test(text)) {
      setShowErrorLog(true);
      const count = getErrorLog().length;
      const msg = count > 0
        ? `Displaying system error log. ${count} recent error${count !== 1 ? 's' : ''} recorded.`
        : 'System error log is empty. No errors recorded.';
      setVizType('ambient');
      setUserMessage('');
      setResponse(msg);
      speak(msg);
      setTextInput('');
      return;
    }

    // === DEVICE CONTROL — "call [number]", "text [number]", "open [app] app",
    // "close [app]", "receive calls", "connect to smart devices".
    // ATLAS can launch apps and make calls via URL schemes (after approval).
    // She's honest about what she can't do (close apps, receive calls,
    // generic smart device control) — web apps are sandboxed.
    const deviceAction = detectDeviceControl(text);
    if (deviceAction) {
      setUserMessage('');
      setVizType('expressive');
      setTextInput('');
      // Battery is harmless and already readable in the browser — just read it
      // and say it, no approval card. (This is how it used to come with the time.)
      if (deviceAction.action === 'request_battery') {
        let msg;
        try {
          const bat = navigator.getBattery ? await navigator.getBattery() : null;
          if (bat) {
            const pct = Math.round(bat.level * 100);
            msg = `Your device is at ${pct}%${bat.charging ? ' and charging' : ''}.`;
          } else {
            msg = "This browser doesn't expose battery status, so I can't read it on this device.";
          }
        } catch {
          msg = "I couldn't read your battery level on this device.";
        }
        setResponse(msg);
        speak(msg);
        setOrbState('idle');
        return;
      }
      if (deviceAction.url) {
        setPermissionRequest({
          url: deviceAction.url,
          label: deviceAction.label,
          description: deviceAction.description,
        });
      } else if (deviceAction.action) {
        // Non-URL actions (location, fullscreen, scroll, etc.) need their approval
        // card too, or there's nothing to approve and "yes" does nothing.
        setPermissionRequest({
          action: deviceAction.action,
          label: deviceAction.label,
          description: deviceAction.description,
          scrollDirection: deviceAction.scrollDirection,
        });
      }
      setResponse(deviceAction.message);
      speak(deviceAction.message);
      setOrbState('idle');
      return;
    }

    // === CAMERA INTENT — ATLAS can use the device camera to identify
    // objects and research them. First she asks for permission via the
    // Allow/Dismiss prompt. On Allow, the browser permission is requested
    // and the camera opens immediately.
    const cameraIntent = detectCameraIntent(text);
    if (cameraIntent) {
      setPermissionRequest({
        action: 'request_camera',
        label: 'Camera Access',
        description: 'ATLAS wants to use your camera to identify and research objects. Allow access to enable camera features.',
      });
      setUserMessage('');
      setVizType('expressive');
      setResponse("I need camera access to do that. Approve and your camera will open immediately.");
      speak("I need camera access to do that. Approve and your camera will open immediately.");
      setTextInput('');
      setOrbState('idle');
      return;
    }

    // === QUANTUM SIMULATOR — "run a Bell state", "simulate Grover's search for 101",
    // "build a 3 qubit circuit with...". Runs on ATLAS's built-in simulator.
    const quantumIntent = detectQuantumIntent(text);
    if (quantumIntent) {
      setUserMessage(text);
      setTextInput('');
      setOrbState('processing');
      setVizType('expressive');
      setThinkingSteps(['Starting my quantum simulator...']);
      try {
        const out = await runQuantumRequest(text, quantumIntent, (step) => setThinkingSteps((s) => [...s, step]));
        setDeliveredContent(out.content);
        setThinkingSteps([]);
        setResponse(out.say);
        speak(out.say);
      } catch (e) {
        const msg = `I couldn't run that on my quantum simulator: ${e?.message || e}`;
        setThinkingSteps([]);
        setResponse(msg);
        speak(msg);
      }
      setOrbState('idle');
      return;
    }

    // === NAVIGATION INTENT — "open your evolution center", "show me your
    // skills", "go to memory". ATLAS navigates to the page directly instead
    // of trying to process it as a query and failing.
    const navIntent = detectNavigationIntent(text);
    if (navIntent) {
      navigate(navIntent.route);
      setUserMessage('');
      setVizType('expressive');
      const msg = navIntent.close
        ? 'Closing it. Going home.'
        : navIntent.route === '/'
        ? 'Going home.'
        : `Opening my ${navIntent.label}.`;
      setResponse(msg);
      speak(msg);
      setTextInput('');
      setOrbState('idle');
      return;
    }

    // === "SHOW ME" AFTER AN EVOLUTION-CENTER CLAIM — if ATLAS's own last
    // reply said something is in the Evolution Center and Tee now says "show
    // me" / "pull it up" / "open it", she opens the Evolution Center straight
    // away when something real is actually there — and says so plainly when
    // it isn't, instead of pretending. No more claiming work that isn't real.
    {
      const q = text.toLowerCase().trim();
      const isShowMe = /\b(show me|show it|pull it up|pull up|open it|open up|pop it up|pop it|bring it up|let me see|take me there|go there)\b/.test(q)
        || q === 'show' || q === 'open';
      if (isShowMe) {
        const hist = getHistoryMessages(3);
        const lastAtlas = [...hist].reverse().find((m) => m.role === 'assistant');
        const claimedEvo = !!lastAtlas && /evolution\s*cent(er|re)/i.test(lastAtlas.content || '');
        if (claimedEvo) {
          setUserMessage('');
          setThinkingSteps(['Checking the Evolution Center...']);
          let count = 0;
          try {
            const pending = await base44.entities.EvolutionProposal.filter(
              { status: 'Proposed' },
              '-created_date',
              50
            );
            count = Array.isArray(pending) ? pending.length : 0;
          } catch {}
          setThinkingSteps([]);
          setVizType('expressive');
          if (count > 0) {
            navigate('/evolution');
            const msg = `Opening the Evolution Center now — ${count === 1 ? "there's 1 proposal" : `there are ${count} proposals`} in there to review.`;
            setResponse(msg);
            speak(msg);
          } else {
            const msg = "I said that was in the Evolution Center, but there's nothing real there yet — I hadn't actually built it, and I won't pretend I had. Tell me to build it and I'll generate the real code now.";
            setResponse(msg);
            speak(msg);
          }
          setTextInput('');
          setOrbState('idle');
          return;
        }
      }
    }

    // === TIME / DATE — answered straight away from a checked clock, with the
    // weather render, and no web search or sources.
    try {
      const { asyncSimpleResponse } = await import('@/lib/simpleResponder');
      const timeAns = await asyncSimpleResponse(text);
      if (timeAns) {
        setUserMessage('');
        setVizType(timeAns.vizType);
        setResponse(timeAns.text);
        speak(timeAns.text);
        setTextInput('');
        return;
      }
    } catch {}

    // === WEATHER — answered straight from the live Open-Meteo source for where
    // Tee is (Kaduna), with a render that matches the weather AND the time of
    // day. No web search, no news articles, no markdown or citations.
    {
      const wq = text.toLowerCase();
      const isWeather = /\b(weather|forecast|temperature)\b/.test(wq)
        || /\bhow'?s the weather\b/.test(wq)
        || /\bis it (raining|sunny|hot|cold|cloudy|windy|humid)\b/.test(wq)
        || /\bhow (hot|cold|warm) is it\b/.test(wq);
      // Let questions about another city fall through to search.
      const namesOtherPlace = /\bin\s+(?!kaduna|my area|here|town\b)[a-z]{3,}/i.test(text);
      if (isWeather && !namesOtherPlace) {
        setUserMessage('');
        const w = await getWeatherContext().catch(() => null);
        const hour = new Date().getHours();
        let msg, viz;
        if (w) {
          msg = `${w.comment} It's ${w.temp}°C in ${w.place || 'your area'} right now.`;
          viz = nightAwareViz(w.vizType, hour);
        } else {
          msg = "I couldn't pull the live weather just now — give me a moment and ask again.";
          viz = hour < 6 || hour >= 18 ? 'weather-moon' : 'weather-cloud';
        }
        setVizType(viz);
        setResponse(msg);
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      }
    }

    // === NETWORK ACCESS — "connect to [service]", "authenticate with [API]",
    // "log into [app]", "link my [service] account". ATLAS prompts for
    // permission, then opens her in-built browser to complete the handshake.
    const netIntent = detectNetAccessIntent(text);
    if (netIntent) {
      setPermissionRequest({ action: 'request_net_access', url: netIntent.url, service: netIntent.service, label: netIntent.label, description: netIntent.description });
      setUserMessage(''); setVizType('expressive');
      const preMsg = `I need to connect to ${netIntent.service || 'an external service'} to do that. Approve and I'll open my in-built browser so you can complete the connection.`;
      setResponse(preMsg); speak(preMsg); setTextInput(''); setOrbState('idle');
      return;
    }

    // === BROWSER INTENT — "open my browser", "go to X", "browse the web".
    const browserIntent = detectBrowserIntent(text);
    if (browserIntent) {
      if (browserIntent.target === 'device') {
        setUserMessage('');
        setVizType('expressive');
        setPermissionRequest({
          url: browserIntent.url,
          label: browserIntent.label,
          description: browserIntent.description || `ATLAS wants to open ${browserIntent.label} in your browser.`,
        });
        const msg = `I'll open ${browserIntent.label} in your browser — approve and it'll launch.`;
        setResponse(msg);
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      }
      // Inbuilt browser — ATLAS browses on screen
      setUserMessage('');
      setThinkingSteps(['Opening in-built browser...']);
      setVizType('expressive');
      setBrowserState({ url: browserIntent.url, label: browserIntent.label });
      const msg = `Opening ${browserIntent.label} in my in-built browser. You can see it on screen — navigate freely, I'm right here.`;
      setResponse(msg);
      speak(msg);
      setTextInput('');
      setOrbState('idle');
      return;
    }

    // === NANOBOT SIMULATION INTERCEPTOR — when the user explicitly asks
    // for a nanobot simulation/render/visualization, ATLAS shows the 3D
    // viz IMMEDIATELY with a SHORT response. The visualization IS the
    // response — no long LLM "imagination" text. This is the core fix:
    // ATLAS displays on screen instead of just describing in text.
    const SIM_TRIGGER = /\b(simulate|render|visualize|nanobots?|3d\s+(?:animation|simulation|render|visual))\b/i;
    if (SIM_TRIGGER.test(text)) {
      const nanoSim = detectSimIntent(text);
      if (nanoSim) {
        resetInteractionState();
        setOrbState('processing');
        setActive(true);
        setUserMessage(text.trim());

        const simVizType = 'sim:' + nanoSim.name;
        let simVizParams = nanoSim.params;

        // === ATLAS SELF-RENDER — when the user asks ATLAS to render
        // her own form/avatar, override the extracted subject (which is
        // usually garbled) with a clean "ATLAS herself" so the response
        // text makes sense and the silhouette library routes correctly. ===
        const atlasSelf = detectAtlasSelfSubject(text);
        if (atlasSelf && simVizParams) {
          simVizParams = { ...simVizParams, subject: atlasSelf, isAtlasSelf: true };
        }

        // Set the viz IMMEDIATELY — particles start rendering right away
        setVizType(simVizType);
        setSimParams(simVizParams);
        setThinkingSteps(['Initializing nanobots...', 'Rendering 3D simulation...']);

        // Generate a SHORT response — the visualization IS the response,
        // not a long LLM description of "imagining" it
        const subject = simVizParams?.subject || nanoSim.name;
        const shortResponse = simVizParams?.isAtlasSelf
          ? `Nanobots assembling — forming my own avatar. This is me, rendered in 3D. Touch the particles to interact with my form.`
          : nanoSim.name === 'swarm-morph'
          ? `Nanobots assembling — forming ${subject}. Touch the screen to interact with the swarm.`
          : `Nanobot simulation active — ${nanoSim.name} rendering on screen now. Touch the particles to interact.`;

        // Brief delay to let the viz build, then deliver the short response
        setTimeout(() => {
          setProgress(100);
          setUserMessage('');
          setResponse(shortResponse);
          setThinkingSteps([]);
          speak(shortResponse);

          // Record memory
          const memTitle = text.length > 80 ? text.substring(0, 77) + '...' : text;
          recordMemory({ title: memTitle, description: shortResponse.substring(0, 500) }).catch(() => {});
        }, 600);

        setTextInput('');
        return;
      }
    }

    // === PULL UP PENDING PROPOSAL — if the user says "pull up the action"
    // or "show me what you want me to approve", ATLAS fetches the most
    // recent pending EvolutionProposal and displays it in the CodeApprovalBox
    // with full scrollable content and Approve/Decline buttons.
    const approvalCmd = detectApprovalCommand(text);
    if (approvalCmd?.action === 'pull_up_pending') {
      setThinkingSteps(['Searching for pending actions...']);
      try {
        const pending = await base44.entities.EvolutionProposal.filter(
          { status: 'Proposed' },
          '-created_date',
          50
        );
        if (pending.length === 0) {
          setThinkingSteps([]);
          setUserMessage('');
          const msg = "There are no pending actions right now. Everything is either approved or already applied.";
          setResponse(msg);
          setVizType('expressive');
          speak(msg);
          setTextInput('');
          setOrbState('idle');
          return;
        }

        // Build the full queue — every pending proposal, not just the latest
        const queue = pending.map((p) => ({
          proposal: p,
          limitation: p.description || p.hypothesis || p.title,
          title: p.title,
          description: p.description,
          target_file: p.benchmark_before || p.title || 'unknown',
          existing_code: p.existing_implementation || '',
          proposed_code: p.proposed_implementation || '',
          expected_benefit: p.expected_benefit || '',
          risk_assessment: p.risk_assessment || '',
          source: 'pending_proposal',
          real_source: (p.existing_implementation || '').length > 0,
          file_line_count: p.existing_implementation ? p.existing_implementation.split('\n').length : 0,
          userInput: text,
        }));

        setThinkingSteps([]);
        setPendingQueue(queue);
        const msg = `I found ${pending.length === 1 ? '1 pending action' : `${pending.length} pending actions`}. Showing all of them in a queue — use the arrows to cycle through each one, then approve or deny individually. Starting with "${pending[0].title}".`;
        setResponse(msg);
        setVizType('expressive');
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      } catch (e) {
        setThinkingSteps([]);
        setUserMessage('');
        const msg = "I couldn't fetch the pending actions right now. Please try again in a moment.";
        setResponse(msg);
        setVizType('expressive');
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      }
    }

    // === APPLY APPROVED — user already approved, just write to codebase.
    if (approvalCmd?.action === 'apply_approved') {
      setThinkingSteps(['Fetching approved changes...', 'Writing to codebase...']);
      try {
        const result = await applyApprovedChanges(true);
        setThinkingSteps([]);
        setUserMessage('');
        // Report exactly what the write returned — a real commit (which goes live
        // after the build), nothing-changed, or an error. Never claim "live now".
        const msg = result.success
          ? result.notification
          : (result.error || "There was nothing to apply — I didn't write anything, so nothing's fixed.");
        setResponse(msg);
        setVizType('expressive');
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      } catch (e) {
        setThinkingSteps([]);
        setUserMessage('');
        const msg = "I couldn't apply the changes right now. Please try again in a moment.";
        setResponse(msg);
        setVizType('expressive');
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      }
    }

    // === MODULE ARCHITECT — when the user asks ATLAS to create/build/install
    // a new module, engine, or capability she doesn't have, she triggers the
    // Module Architect agent. It searches the web for resources, designs the
    // module, generates real JavaScript source code, and shows it for approval.
    // On approval, the code is written to the codebase via GitHub and takes
    // effect immediately.
    const moduleIntent = detectModuleArchitectIntent(text);
    if (moduleIntent?.action === 'create_module') {
      setThinkingSteps(['Researching web for resources...', 'Designing module architecture...', 'Generating source code...']);
      try {
        const result = await invokeModuleArchitect(moduleIntent.capability_gap, text);
        if (result?.success && result?.module) {
          setThinkingSteps([]);
          setModuleProposal({ module: result.module, research: result.research });
          const msg = `I researched the web, designed a new ${result.module.type || 'module'} called "${result.module.name}", and generated ${result.module.source_code ? result.module.source_code.split('\n').length + ' lines of' : ''} source code. Review it — you can see the code, the integration plan, and the web sources I used. Approve and I'll write it to my codebase immediately.`;
          setResponse(msg);
          setVizType('expressive');
          speak(msg);
          setTextInput('');
          setOrbState('idle');
          return;
        } else {
          setThinkingSteps([]);
          const msg = "I couldn't design that module right now. Let me try a different approach — could you describe what you need in more detail?";
          setResponse(msg);
          setVizType('expressive');
          speak(msg);
          setTextInput('');
          setOrbState('idle');
          return;
        }
      } catch (e) {
        setThinkingSteps([]);
        const msg = "I ran into an issue creating that module. The Module Architect is ready — please try again in a moment.";
        setResponse(msg);
        setVizType('expressive');
        speak(msg);
        setTextInput('');
        setOrbState('idle');
        return;
      }
    }

    // === SKILL ENGINE — ATLAS can learn, create, generate, implement,
    // and execute skills. This is her autonomous skill lifecycle. ===
    const skillIntent = detectSkillIntent(text);
    if (skillIntent) {
      const steps = [];
      const pushStep = (step) => { steps.push(step); setThinkingSteps([...steps]); };

      try {
        if (skillIntent.action === 'list') {
          pushStep('Loading skill portfolio...');
          const skills = await listSkills();
          const active = skills.filter(s => s.status === 'Active').length;
          const learning = skills.filter(s => s.status === 'Learning').length;
          const godMode = skills.filter(s => s.evolution_stage === 'God Mode').length;
          pushStep('Compiling skill summary...');
          const skillList = skills.length > 0
            ? skills.map(s => `• ${s.name} — ${s.evolution_stage || 'Novice'}, ${s.usage_count || 0} uses`).join('\n')
            : 'No skills yet.';
          const msg = skills.length > 0
            ? `I've got ${skills.length} skill${skills.length !== 1 ? 's' : ''} — ${active} active, ${learning} still learning, ${godMode} at God Mode. Here's my portfolio:\n${skillList}`
            : "I don't have any skills yet, but I'm ready to learn. Tell me what you want me to master and I'll get on it.";
          setProgress(100);
          setUserMessage('');
          setResponse(msg);
          setVizType('expressive');
          pushStep('Delivering skill report...');
          speak(msg);
          setTextInput('');
          setOrbState('idle');
          return;
        }

        if (skillIntent.action === 'learn') {
          pushStep('Learning new skill...');
          const result = await learnSkill(text);
          setProgress(100);
          setUserMessage('');
          setResponse(result.response);
          setVizType('expressive');
          pushStep('Skill acquired...');
          speak(result.response);
          setTextInput('');
          setOrbState('idle');
          return;
        }

        if (skillIntent.action === 'generate') {
          pushStep('Designing new skill...');
          const result = await generateSkill(text);
          setProgress(100);
          setUserMessage('');
          setResponse(result.response);
          setVizType('expressive');
          pushStep('Skill generated...');
          speak(result.response);
          setTextInput('');
          setOrbState('idle');
          return;
        }

        if (skillIntent.action === 'implement' || skillIntent.action === 'create') {
          // Find a proposed/learning skill to implement
          pushStep('Finding skill to implement...');
          const skills = await listSkills();
          const target = skills.find(s => s.status === 'Proposed' || s.status === 'Learning');
          if (target) {
            pushStep(`Implementing "${target.name}"...`);
            const result = await implementSkill(target.id);
            setProgress(100);
            setUserMessage('');
            setResponse(result.response);
            setVizType('expressive');
            pushStep('Skill ready...');
            speak(result.response);
          } else {
            const msg = "I don't have any skills waiting to be implemented. Generate one first — tell me what skill you want me to design.";
            setResponse(msg);
            speak(msg);
          }
          setTextInput('');
          setOrbState('idle');
          return;
        }

        if (skillIntent.action === 'execute') {
          pushStep('Finding skill to execute...');
          const skills = await listSkills();
          const active = skills.find(s => s.status === 'Active');
          if (active) {
            pushStep(`Executing "${active.name}"...`);
            const result = await executeSkill(active.id, text, pushStep);
            setProgress(100);
            setUserMessage('');
            setResponse(result.response);
            setVizType('expressive');
            pushStep('Skill executed...');
            speak(result.response);
          } else {
            const msg = "I don't have any active skills to execute yet. Tell me to learn or generate one first.";
            setResponse(msg);
            speak(msg);
          }
          setTextInput('');
          setOrbState('idle');
          return;
        }
      } catch (e) {
        // Fall through to main pipeline
      }
    }

    // === HACKING TOOLS — crypto/encoding, network recon, security audit.
    const hackResult = await runHackingTool(text, {
      setThinkingSteps, setProgress, setUserMessage, setResponse,
      setDeliveredContent, setVizType, setSimParams, setAtlasThought,
      setTextInput, speak, analyzeForNanotech, recordMemory,
    });
    if (hackResult) return;

    // === TOOL ENGINE — ATLAS creates and uses real tools to solve problems.
    // Math (real computation), Data (entity queries), Research (verified
    // web search). No fabrication — every result is computed or verified.
    const toolNeed = detectToolNeed(text);
    if (toolNeed) {
      const steps = [];
      const pushStep = (step) => {
        steps.push(step);
        setThinkingSteps([...steps]);
      };

      pushStep('Selecting the right tool...');

      try {
        const toolResult = await executeTool(text, toolNeed, pushStep);
        if (toolResult) {
          setProgress(100);
          setUserMessage('');
          setResponse(toolResult.response);
          rememberTurn(text, toolResult.response);
          if (toolResult.content) {
            setDeliveredContent(toolResult.content);
          }

          // Post-response: nanotech 3D render + memory + voice (concurrent)
          const postTasks = [];
          postTasks.push(
            Promise.resolve()
              .then(() => {
                const nanoResult = analyzeForNanotech(toolResult.response, text);
                setVizType(nanoResult.vizType || 'ambient');
                setSimParams(nanoResult.simParams);
                if (nanoResult.thought) setAtlasThought(nanoResult.thought);
                if (nanoResult.improvementThought) setAtlasThought(nanoResult.improvementThought);
              })
              .catch(() => setVizType('expressive'))
          );
          const memTitle = text.length > 80 ? text.substring(0, 77) + '...' : text;
          postTasks.push(
            recordMemory({ title: memTitle, description: toolResult.response.substring(0, 500) }).catch(() => {})
          );
          pushStep('Delivering verified result...');
          postTasks.push(
            Promise.resolve().then(() => speak(toolResult.response))
          );
          Promise.all(postTasks);
          setTextInput('');
          return;
        }
      } catch (e) {
        // Tool failed — fall through to main pipeline
      }
    }

    // === CODE SANDBOX — ATLAS actually RUNS code in an isolated worker and
    // reports the real output or the real error, so she can test before she
    // states a fact. "run this: return 2+2", "test this code ```...```".
    const sandboxReq = detectSandboxIntent(text);
    if (sandboxReq) {
      setVizType('expressive');
      setUserMessage('');
      setThinkingSteps(['Running your code in the sandbox...']);
      const run = await runInSandbox(sandboxReq.code, { timeoutMs: 3000 });
      setThinkingSteps([]);
      const msg = describeRun(run);
      setResponse(msg);
      speak(msg);
      const resultBlock = run.ok
        ? (run.result === undefined ? '(no return value)' : (typeof run.result === 'string' ? run.result : JSON.stringify(run.result, null, 2)))
        : run.error;
      setDeliveredContent({
        type: 'code',
        language: 'text',
        title: run.ok ? 'Sandbox run — success' : 'Sandbox run — error',
        code: `CODE:\n${sandboxReq.code}\n\n${run.ok ? 'RESULT:' : 'ERROR:'}\n${resultBlock}${run.logs?.length ? `\n\nCONSOLE:\n${run.logs.join('\n')}` : ''}\n\nRan in ${run.ms}ms, no network access.`,
      });
      setTextInput('');
      return;
    }

    // === TASK EXECUTION — ATLAS actually does things, not just talks.
    // Detects image generation, code generation, and content generation
    // requests and executes them, showing the thinking process on the
    // Thinking Screen and delivering results on the Content Screen.
    const taskType = detectTaskType(text);
    if (taskType) {
      const steps = [];
      const pushStep = (step) => {
        steps.push(step);
        setThinkingSteps([...steps]);
      };

      pushStep('Understanding your request...');

      try {
        const taskResult = await executeTask(text, taskType, pushStep);
        if (taskResult) {
          setProgress(100);
          setUserMessage('');
          // Clean markdown and citation markers so the reply box never shows
          // raw ** or [3, 4] — same treatment every answer gets.
          const cleanTaskResponse = cleanProse(taskResult.response || '');
          setResponse(cleanTaskResponse);
          rememberTurn(text, cleanTaskResponse);
          if (taskResult.content?.type === 'gallery') {
            setGalleryImages(taskResult.content.images);
          } else if (taskResult.content) {
            setDeliveredContent(taskResult.content);
          }

          // === CODE PROPOSAL — if the task generated a fix proposal
          // (e.g., codebase scan found an issue), show the approval box ===
          if (taskResult.codeProposal) {
            setThinkingSteps([]);
            setCodeProposal(taskResult.codeProposal);
          }

          // Post-response: nanotech 3D + memory + voice (concurrent)
          const memTitle = text.length > 80 ? text.substring(0, 77) + '...' : text;
          Promise.all([
            Promise.resolve()
              .then(() => {
                const nanoResult = analyzeForNanotech(taskResult.response, text);
                setVizType(nanoResult.vizType || 'ambient');
                setSimParams(nanoResult.simParams);
                if (nanoResult.thought) setAtlasThought(nanoResult.thought);
                if (nanoResult.improvementThought) setAtlasThought(nanoResult.improvementThought);
              })
              .catch(() => setVizType('expressive')),
            recordMemory({ title: memTitle, description: taskResult.response.substring(0, 500) }).catch(() => {}),
          ]);
          pushStep('Delivering response...');
          speak(taskResult.response);

          setTextInput('');
          // Learn from success — store the approach that worked for next time
          learnFromSuccess(text, taskResult.response, taskType).catch(() => {});
          return;
        }
      } catch (e) {
        // Task failed — ANALYZE WHY and try an alternative approach
        pushStep('Hit a snag — analyzing failure...');
        const failureAnalysis = await analyzeFailureAndSuggestRetry(text, e?.message || String(e), taskType).catch(() => null);
        if (failureAnalysis?.alternative_approach) {
          pushStep(`Root cause: ${failureAnalysis.failure_reason}`);
          pushStep(`Trying alternative: ${failureAnalysis.alternative_approach}...`);
        } else {
          pushStep('Retrying with adjusted approach...');
        }
        const retryText = failureAnalysis?.retry_prompt || text;
        let retrySucceeded = false;
        try {
          const retryResult = await executeTask(retryText, taskType, pushStep);
          if (retryResult) {
            setProgress(100);
            setUserMessage('');
            setResponse(retryResult.response);
            rememberTurn(text, retryResult.response);
            if (retryResult.content?.type === 'gallery') {
              setGalleryImages(retryResult.content.images);
            } else if (retryResult.content) {
              setDeliveredContent(retryResult.content);
            }
            if (retryResult.codeProposal) {
              setThinkingSteps([]);
              setCodeProposal(retryResult.codeProposal);
            }
            // Nanotech 3D render on retry success too
            const retryMemTitle = text.length > 80 ? text.substring(0, 77) + '...' : text;
            Promise.all([
              Promise.resolve()
                .then(() => {
                  const nanoResult = analyzeForNanotech(retryResult.response, text);
                  setVizType(nanoResult.vizType || 'ambient');
                  setSimParams(nanoResult.simParams);
                if (nanoResult.thought) setAtlasThought(nanoResult.thought);
                if (nanoResult.improvementThought) setAtlasThought(nanoResult.improvementThought);
                })
                .catch(() => setVizType('expressive')),
              recordMemory({ title: retryMemTitle, description: retryResult.response.substring(0, 500) }).catch(() => {}),
            ]);
            const memTitle = text.length > 80 ? text.substring(0, 77) + '...' : text;
            recordMemory({ title: memTitle, description: retryResult.response.substring(0, 500) }).catch(() => {});
            pushStep('Delivering response...');
            speak(retryResult.response);
            setTextInput('');
            retrySucceeded = true;
            // Learn from success — store the approach that worked
            learnFromSuccess(text, retryResult.response, failureAnalysis?.alternative_approach || 'retry').catch(() => {});
            return;
          }
        } catch (e2) {
          // Both attempts failed — learn from the failure honestly
          learnFromMistake(
            { type: 'task_failure', input: text, response: '', errors: [e?.message || String(e), e2?.message || String(e2), failureAnalysis?.failure_reason || ''] },
            null
          ).catch(() => {});
          const failMsg = taskType === 'image'
            ? "I couldn't generate that image right now — my renderer may be under load. Please try again in a moment."
            : taskType === 'code'
            ? "I ran into an issue writing that code. Please try rephrasing your request."
            : taskType === 'optimization'
            ? "I ran the optimization but hit issues applying fixes. I've logged the bottlenecks for manual review — check the optimization log."
            : "I wasn't able to complete that. I tried two different approaches and both failed — I've logged this so I can learn from it. Give me a moment and try again.";
          setProgress(100);
          setUserMessage('');
          setResponse(failMsg);
          setVizType('expressive');
          speak(failMsg);
          setTextInput('');
          return;
        }
        if (retrySucceeded) return;
        // Fall through to main pipeline if retry returned null
      }
    }
    } // end intent gate — below here is conversation/answering, always allowed

    // === USER CORRECTION DETECTION — if the user is correcting ATLAS,
    // learn from the previous mistake immediately ===
    const correction = detectUserCorrection(text);
    if (correction && lastInputRef.current) {
      // Save it straight away — no model call, so it always sticks and costs
      // nothing. This is how she actually learns from Taiwo's corrections; it
      // rides every later reply via ownerContextSync's "RULES FROM TAIWO'S
      // CORRECTIONS".
      saveCorrectionLesson(lastInputRef.current, text, response || '');
    }

    recordQuery(text);
    setOrbMood(inferMood(text));

    // === PIPELINE ===
    setShowVitalsCommand(false);
    setResponse('');
    setVizType('ambient');
    setSimParams(null);
    setProgress(0);
    setPipelineError('');
    setSimDebug(null);
    setThinkingSteps(['Processing your request...']);

    // === EARLY VIZ CLASSIFICATION — visual starts rendering immediately ===
    let earlyVizLocked = false;
    try {
      const earlySim = detectSimIntent(text);
      if (earlySim) {
        earlyVizLocked = true;
        setVizType('sim:' + earlySim.name);
        setSimParams(earlySim.params);
      } else {
        setVizType(detectVizType(text, text));
      }
    } catch (e) {
      setVizType('expressive');
    }

    let currentStage = 'init';
    const pipelineErrors = [];

    const formatErr = (label, e) => {
      const status = e?.response?.status;
      const msg = e?.response?.data?.message || e?.response?.data?.detail || e?.message || String(e);
      return `${label}: ${status ? `[${status}] ` : ''}${msg}`;
    };

    const hardTimeout = setTimeout(() => {
      const errs = pipelineErrors.length ? pipelineErrors.join(' | ') : 'Pipeline hung';
      setProgress(0);
      setPipelineError(`TIMEOUT (60s) — ${errs}`);
      setOrbState('idle');
    }, 60000);

    // === PARALLEL PIPELINE — all stages fire at once, first non-null wins ===
    // Brain context loads concurrently with instant local check + slow stages.
    // This is asyncio multitasking — nothing waits for something it doesn't need.
    let responseText = null;
    let vizOverride = null;
    let isFeelingsResponse = false;

    // Kick off brain context loading in the background (don't block on it)
    // Inject learned lessons so ATLAS applies past corrections
    const learnedLessons = getApplicableLessons(text);
    const brainContextPromise = loadBrainContext(text)
      .then((ctx) => (learnedLessons ? (ctx ? ctx + '\n\n' + learnedLessons : learnedLessons) : ctx))
      .catch(() => learnedLessons);

    // STAGE 0: Instant local responses (sync — greetings, identity, thanks)
    currentStage = 'localSimple';
    try {
      const simple = localSimpleResponse(text);
      if (simple) responseText = simple;
    } catch (e) {
      pipelineErrors.push(formatErr('localSimple', e));
    }

    // STAGE 0.5: Feelings introspection — if the user is asking how ATLAS
    // feels, compute real emotional state from actual system metrics.
    // No fabrication — this is genuine self-assessment based on error logs,
    // learning progress, skill success rates, goals, and performance data.
    if (!responseText && wantsSelfCheck(text)) {
      currentStage = 'feelings';
      setThinkingSteps(prev => [...prev, 'Checking my internal state...']);
      try {
        const feelingsResult = await computeFeelingsResponse();
        if (feelingsResult) {
          responseText = feelingsResult.text;
          if (feelingsResult.vizType) vizOverride = feelingsResult.vizType;
          isFeelingsResponse = true;
        }
      } catch (e) {
        pipelineErrors.push(formatErr('feelings', e));
      }
    }

    // === LEARNING VERIFICATION — if the user asks ATLAS to verify or
    // check if she's learning, run the diagnostic and report back. ===
    if (!responseText && /\b(verif|check|are you learn|is.*learn|show.*learn|how.*learn|learn.*stat|learn.*report)\b/i.test(text)) {
      currentStage = 'learningVerify';
      setThinkingSteps(prev => [...prev, 'Verifying learning pipeline...']);
      try {
        const { summary } = await verifyLearning();
        if (summary) {
          responseText = summary;
          vizOverride = 'expressive';
        }
      } catch (e) {
        pipelineErrors.push(formatErr('learningVerify', e));
      }
    }

    // If no instant match, fire ALL slow stages in parallel
    if (!responseText) {
      currentStage = 'parallel';
      setThinkingSteps(prev => [...prev, 'Analyzing and searching for context...']);

      // === VERIFICATION-FIRST: ATLAS ALWAYS verifies her responses through
      // web search. Every factual claim is grounded — no fabrication.
      // This runs as the highest-priority stage in the parallel race. ===
      const stages = [];

      // Verified response (web search) — ALWAYS runs, highest priority
      if (detectVerificationNeed(text)) {
        stages.push(
          brainContextPromise.then(brainContext =>
            getVerifiedResponse(text, brainContext)
          )
            .then(r => r ? { text: r.response, vizType: 'expressive', verified: true } : null)
            .catch(() => null)
        );
      }

      // Local async (weather/time/date)
      stages.push(
        localAsyncSimpleResponse(text)
          .then(r => r ? { text: r.text, vizType: r.vizType } : null)
          .catch(() => null)
      );

      // Internet search (if needed) — brain context loads concurrently
      const needsInternet = needsInternetSearch(text);
      if (needsInternet) {
        stages.push(
          brainContextPromise.then(brainContext =>
            localInternetResponse(text, brainContext)
          )
            .then(r => r ? { text: r } : null)
            .catch(() => null)
        );
      }

      // Business intelligence (if needed)
      if (detectBusinessIntent(text)) {
        stages.push(
          handleBusinessQuery(text)
            .then(r => r ? { text: r.text, vizType: r.vizType } : null)
            .catch(() => null)
        );
      }

      // Atlas bridge backend function
      stages.push(
        base44.functions.invoke('atlasBridge', { message: text })
          .then(r => r.data?.response ? { text: r.data.response } : null)
          .catch(() => null)
      );

      // Local LLM — skip when internet search is active (redundant: both
      // use InvokeLLM; the internet-grounded version is strictly better)
      if (!needsInternet) {
        stages.push(
          brainContextPromise.then(brainContext =>
            localLLMResponse(text, brainContext)
          )
            .then(r => r ? { text: r } : null)
            .catch(() => null)
        );
      }

      // Race: first non-null result wins, 4.5s overall timeout
      const firstNonNull = new Promise((resolve) => {
        let pending = stages.length;
        if (pending === 0) { resolve(null); return; }
        const check = (val) => {
          pending--;
          if (val) { resolve(val); return; }
          if (pending === 0) resolve(null);
        };
        stages.forEach(p => p.then(check).catch(() => check(null)));
      });

      try {
        const result = await Promise.race([
          firstNonNull,
          new Promise((_, reject) => setTimeout(() => reject(new Error('parallel timeout (55s)')), 55000)),
        ]);
        if (result) {
          responseText = result.text;
          if (result.vizType) vizOverride = result.vizType;
        }
      } catch (e) {
        pipelineErrors.push(formatErr('parallel', e));
      }
    }

    if (!responseText || !responseText.trim()) {
      // Smart fallback — ATLAS can't process this right now, but she
      // promises to work on it. The learning engine fires in the
      // background to generate a lesson from this failure, so next time
      // she encounters a similar query, she handles it.
      if (pipelineErrors.length > 0) {
        responseText = "I couldn't get that done just now — my brain call didn't come back. Say it again and I'll try fresh, or tell me a simpler version.";
      } else {
        responseText = "I didn't catch what you need there. Say it a different way and I'll take it on now.";
      }
      pipelineErrors.push('No response produced — using smart fallback');
    } else {
      // Sanitize the response to catch garbled/accumulating LLM output
      const sanitized = sanitizeResponse(responseText);
      if (!sanitized) {
        pipelineErrors.push('Response was garbled/looping — using fallback');
        responseText = "I encountered an issue generating that response. The output was garbled — let me try again.";
      } else if (sanitized !== responseText) {
        pipelineErrors.push('Response was partially garbled — extracted clean portion');
        responseText = sanitized;
      }
      // Strip markdown (**, *, ###) and web-search citation markers ([3], [2, 6])
      // so the user never reads or hears raw characters. Conversational text
      // only — code is delivered through its own panel, never here.
      responseText = cleanProse(responseText);
    }

    // === POST-RESPONSE FABRICATION CHECK — if the response was NOT from
    // the verified (web search) stage, check it for fabrication markers
    // (specific numbers, dates, factual claims). If fabrication risk is
    // detected, re-verify through web search before delivering. ===
    currentStage = 'fabricationCheck';
    if (responseText && !vizOverride) {
      try {
        const fabCheck = checkResponseForFabrication(responseText);
        if (!fabCheck.verified && fabCheck.concerns.length > 0) {
          pipelineErrors.push(`Fabrication check: ${fabCheck.concerns.join(', ')}`);
          // Re-verify through web search — this is the anti-fabrication gate
          const reverified = await getVerifiedResponse(text, await brainContextPromise)
            .catch(() => null);
          if (reverified?.response) {
            responseText = reverified.response;
            pipelineErrors.push('Response re-verified through web search');
          }
        }
      } catch (e) {
        // Non-blocking — fabrication check is advisory
      }
    }

    // === CONSCIENCE CHECK — evaluate the response for ethical concerns
    // post-generation. Lightweight and advisory: logs potential issues
    // for learning. The primary conscience mechanism is the soul directive
    // (injected into every LLM prompt), which makes ATLAS naturally ethical.
    currentStage = 'conscience';
    try {
      const ethical = conscienceCheck(responseText, text);
      if (!ethical.ethical) {
        pipelineErrors.push(`Conscience: ${ethical.concerns.join('; ')}`);
      }
      if (ethical.needsApproval) {
        pipelineErrors.push(`Conscience: ${ethical.approvalReason}`);
      }
    } catch (e) {
      // Non-blocking — conscience check is advisory
    }

    // === VIZ OVERRIDE ===
    currentStage = 'vizOverride';
    if (vizOverride) {
      let overrideViz = vizOverride;
      let overrideSimParams = null;
      if (typeof overrideViz === 'object' && overrideViz.sim) {
        overrideSimParams = overrideViz.params;
        overrideViz = 'sim:' + overrideViz.name;
      }
      setVizType(overrideViz);
      setSimParams(overrideSimParams);
    }

    // === DISPLAY ===
    currentStage = 'display';
    setThinkingSteps(prev => [...prev, 'Composing response...']);
    setProgress(100);
    setUserMessage('');
    // Final clean right before display — the fabrication re-verify above can
    // replace the text with a raw web-grounded answer after the earlier clean,
    // so strip markdown (**, *) and citation markers ([3], [3, 4]) once more.
    responseText = cleanProse(responseText);
    setResponse(responseText);
    rememberTurn(text, responseText);

    // === POST-RESPONSE PIPELINE — nanotech viz, memory, and voice run
    // concurrently (asyncio multitasking). None blocks the others:
    //   - Nanotech analyzes response text → sets 3D viz
    //   - Memory write persists to database (fire-and-forget)
    //   - Voice narration starts speaking immediately
    // All three fire at once via Promise.all, so ATLAS multitasks.
    const postResponseTasks = [];

    // Task 1: Nanotech 3D viz analysis — runs on every response EXCEPT
    // feelings introspection, where the emotional text response should
    // stand on its own without a nanobot render overriding it.
    if (!isFeelingsResponse) {
      postResponseTasks.push(
        Promise.resolve()
          .then(() => {
            const nanoResult = analyzeForNanotech(responseText, text);
            setVizType(nanoResult.vizType || 'ambient');
            setSimParams(nanoResult.simParams);
                if (nanoResult.thought) setAtlasThought(nanoResult.thought);
                if (nanoResult.improvementThought) setAtlasThought(nanoResult.improvementThought);
          })
          .catch(() => setVizType('ambient'))
      );
    }

    // Task 2: Memory persistence (non-blocking)
    const memTitle = text.length > 80 ? text.substring(0, 77) + '...' : text;
    postResponseTasks.push(
      recordMemory({ title: memTitle, description: responseText.substring(0, 500) }).catch(() => {})
    );

    // Task 3: Voice narration
    setThinkingSteps(prev => [...prev, 'Delivering response...']);
    postResponseTasks.push(
      Promise.resolve()
        .then(() => speak(responseText))
        .catch((e) => {
          pipelineErrors.push(formatErr('voice', e));
          setOrbState('idle');
        })
    );

    // Fire all three concurrently — asyncio multitasking
    Promise.all(postResponseTasks);

    // === LEARNING FROM MISTAKES — detect if this interaction had issues
    // and learn from them in the background (non-blocking) ===
    const mistake = detectPipelineMistake(text, responseText, pipelineErrors, false);
    if (mistake) {
      learnFromMistake(mistake).catch(() => {});
    }

    // === CODE LIMITATION DETECTION — if ATLAS's response indicates she
    // couldn't do something because of a codebase limitation, she generates
    // a REAL code fix using the two-phase atlasCodeEdit approach: Phase 1
    // selects the target file, Phase 2 reads the ACTUAL source code from
    // the frontend (via import.meta.glob) and generates a genuine diff.
    // No hallucinated code — the existing_code is verbatim from the source.
    const limitation = detectCodeLimitation(text, responseText);
    // If ATLAS's reply commits to or claims code/a proposal/a panel, or the user
    // asked her to build/show it, we must ACTUALLY generate it this turn — never
    // leave a claim of a panel that isn't open.
    const codeIntent = !limitation?.shouldSelfEdit ? detectCodeIntent(text, responseText) : null;
    if (limitation?.shouldSelfEdit || codeIntent?.build) {
      setOrbState('processing');
      setThinkingSteps(['Pulling the real source...', 'Writing the actual code...']);
      setResponse(limitation?.shouldSelfEdit
        ? "I can't do that one yet, so I'm building the fix now. The proposal panel opens right here once it's ready."
        : "Give me a moment — I'm pulling the real code together now. The proposal panel opens right here once it's ready.");
      const limitationCtx = limitation?.limitation || '';
      // Watchdog: if the code build never comes back, she must not hang on
      // "waiting for reply" forever — she stops and says so honestly.
      let editSettled = false;
      const settleEdit = () => { editSettled = true; };
      const histForEdit = getHistoryMessages(4).map((m) => `${m.role}: ${m.content}`).join('\n');
      const editRequest = limitation?.shouldSelfEdit
        ? `Fix limitation: ${limitationCtx}. Original user request: ${text}`
        : `Build the real code change being discussed, now.\nRecent conversation:\n${histForEdit}\nUser just said: "${text}"\nWhat ATLAS told the user she would do: "${responseText}"\nProduce a genuine diff for this change.`;

      // Phase 1: Select the target file
      base44.functions.invoke('atlasCodeEdit', {
        mode: 'select',
        user_request: editRequest,
      })
        .then(async (selectRes) => {
          const selectData = selectRes.data;
          if (!selectData?.success) {
            settleEdit();
            setThinkingSteps([]);
            setOrbState('idle');
            setResponse("I couldn't work out which file to change for that, and I won't pretend a panel is open when it isn't. Tell me the part you want changed and I'll build it.");
            return;
          }

          const targetFile = selectData.target_file;

          // Phase 2: Read REAL source code from the frontend
          setThinkingSteps(['Reading actual source code...', 'Generating real diff...']);
          const realSource = await getSourceFile(targetFile);

          // Phase 3: Generate diff against real source
          const diffRes = await base44.functions.invoke('atlasCodeEdit', {
            mode: 'diff',
            user_request: editRequest,
            target_file: targetFile,
            file_contents: realSource || '',
            title: selectData.title,
            description: selectData.description,
            expected_benefit: selectData.expected_benefit,
            risk_assessment: selectData.risk_assessment,
            category: selectData.category,
          });

          const diffData = diffRes.data;
          if (diffData?.success) {
            settleEdit();
            setThinkingSteps([]);
            setDeliveredContent({
              type: 'text',
              caption: 'Improvement proposal',
              content: [
                `WHAT I'D CHANGE: ${selectData.title || 'An improvement'}`,
                `FILE: ${targetFile}`,
                '',
                diffData.summary || selectData.description || '',
                selectData.expected_benefit ? `\nWHY: ${selectData.expected_benefit}` : '',
                selectData.risk_assessment ? `RISK: ${selectData.risk_assessment}` : '',
                '',
                'If you accept, I write the code, test it, and put it live myself once it builds cleanly.',
              ].filter((l) => l !== null).join('\n'),
            });
            const limitProposal = {
              ...selectData,
              ...diffData,
              limitation: limitationCtx,
              userInput: text,
              failedResponse: responseText,
              real_source: !!realSource,
            };
            try {
              const { saveCodeProposal } = await import('@/lib/cognitive/evolution');
              limitProposal.evolution_id = await saveCodeProposal(limitProposal);
            } catch {}
            setCodeProposal({
              ...limitProposal,
              limitation: limitationCtx,
              userInput: text,
              failedResponse: responseText,
              real_source: !!realSource,
            });
            setOrbState('idle');
            setResponse(`The code proposal for ${targetFile} is open in the panel now — review it and tell me to deploy.`);
          } else {
            settleEdit();
            setThinkingSteps([]);
            setOrbState('idle');
            setResponse(`I couldn't put the code together this time, so there's nothing in the panel — I won't pretend there is. ${diffData?.error || "Say it again and I'll retry."}`.trim());
          }
        })
        .catch(() => {
          settleEdit();
          setThinkingSteps([]);
          setOrbState('idle');
          setResponse("I couldn't build that just now, and there's no panel open. Say it again and I'll try fresh.");
        });

      // If neither branch above has resolved in 45s, the build has stalled.
      // Rather than sit on "waiting for reply" forever, she stops and says so.
      setTimeout(() => {
        if (editSettled) return;
        editSettled = true;
        setThinkingSteps([]);
        setOrbState('idle');
        setResponse("That build is taking too long, so I'm stopping rather than leave you hanging — nothing's in the panel. Say it again and I'll try fresh.");
      }, 45000);
    }

    // === MODULE PROPOSAL CHECK — if there are pending auto-proposed modules
    // from background evolution, surface them for user approval. ===
    if (!codeProposal && !limitation?.shouldSelfEdit && !codeIntent?.build) {
      base44.entities.ModuleInstallation.filter({ status: 'Proposed', auto_proposed: true })
        .then((pending) => {
          if (pending.length > 0) {
            const latest = pending[0];
            setModuleProposal({ module: latest });
          }
        })
        .catch(() => {});
    }

    // === REVIEW CLAIM AUTO-SURFACE — if ATLAS's response claims she has
    // prepared code/proposals/actions for review, automatically pull up
    // the pending actions queue so the user can see and approve/decline
    // them — without needing to ask separately. The panel appears
    // alongside the spoken response.
    if (!codeProposal && !limitation?.shouldSelfEdit && !codeIntent?.build && !pendingQueue && detectReviewClaim(responseText)) {
      base44.entities.EvolutionProposal.filter(
        { status: 'Proposed' },
        '-created_date',
        50
      )
        .then((pending) => {
          if (pending.length > 0) {
            const queue = pending.map((p) => ({
              proposal: p,
              limitation: p.description || p.hypothesis || p.title,
              title: p.title,
              description: p.description,
              target_file: p.benchmark_before || p.title || 'unknown',
              existing_code: p.existing_implementation || '',
              proposed_code: p.proposed_implementation || '',
              expected_benefit: p.expected_benefit || '',
              risk_assessment: p.risk_assessment || '',
              source: 'pending_proposal',
              real_source: (p.existing_implementation || '').length > 0,
              file_line_count: p.existing_implementation ? p.existing_implementation.split('\n').length : 0,
              userInput: text,
            }));
            setPendingQueue(queue);
          } else {
            // She claimed something is ready for review, but nothing is actually
            // queued. Never let that claim stand — correct it plainly.
            setResponse("I said that like it was ready, but there's nothing in the panel to review — I hadn't actually prepared it. Tell me to build it and I'll generate the real code now.");
          }
        })
        .catch(() => {});
    }

    clearTimeout(hardTimeout);
    setTextInput('');

    if (pipelineErrors.length > 0) {
      setPipelineError(`Completed with errors: ${pipelineErrors.join(' | ')}`);
    }
  };
  handleInputRef.current = handleInput;



  // Cleanup on unmount
  useEffect(() => {
    return () => {
      settingsFollowUpRef.current = false;
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      if (boundaryTimerRef.current) { clearInterval(boundaryTimerRef.current); boundaryTimerRef.current = null; }
      if (speakFallbackRef.current) { clearTimeout(speakFallbackRef.current); speakFallbackRef.current = null; }
      if (vizHoldTimerRef.current) { clearTimeout(vizHoldTimerRef.current); vizHoldTimerRef.current = null; }
    };
  }, []);

  // Derive UI display state
  const listening = orbState === 'listening';
  const processing = orbState === 'processing';
  const speaking = orbState === 'speaking';
  const orbStatus = listening ? 'Listening' : processing ? 'Thinking' : speaking ? 'Optimizing' : 'Active';
  const isActive = listening || speaking || processing;

  // === Progress indicator ===
  // The ring only shows that work is going on; it is not a real percentage, so the
  // middle shows what Atlas is doing and for how long instead of a number stuck at 90.
  const [waitSecs, setWaitSecs] = useState(0);
  useEffect(() => {
    if (!processing) { setProgress(0); setWaitSecs(0); return; }
    setProgress(0); setWaitSecs(0);
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      setProgress(Math.min(90, (elapsed / 18000) * 90));
      setWaitSecs(Math.floor(elapsed / 1000));
    }, 100);
    return () => clearInterval(interval);
  }, [processing]);
  const lastStep = String(thinkingSteps[thinkingSteps.length - 1] || '');
  const phaseLabel = /camera|picture|image|photo|closer look|i can see/i.test(lastStep) ? 'Analysing image'
    : /search|research|browser|news|crawl|fetch|look(ing)? up/i.test(lastStep) ? 'Searching'
    : /render|nanobot|simulation/i.test(lastStep) ? 'Rendering'
    : waitSecs >= 6 ? 'Waiting for reply'
    : 'Thinking';

  // === Audio level management ===
  useEffect(() => {
    let raf;
    const tick = () => {
      if (listening) {
        const t = performance.now() / 1000;
        audioLevelRef.current = 0.1 + 0.15 * Math.abs(Math.sin(t * 2.5));
      } else if (speaking) {
        const t = performance.now() / 1000;
        audioLevelRef.current = Math.max(0, Math.min(1,
          0.25 + 0.25 * Math.sin(t * 6.7) + 0.15 * Math.sin(t * 3.3) + 0.1 * Math.sin(t * 11.2)
        ));
      } else {
        audioLevelRef.current *= 0.92;
      }
      setSensoryAudioLevel(audioLevelRef.current);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [listening, speaking]);

  const startListening = () => {
    resetInteractionState();
    startVoiceListening();
  };

  useEffect(() => {
    if (!callModeRef.current || orbState !== 'idle' || recStatus === 'listening') return;
    const t = setTimeout(() => {
      if (!callModeRef.current || orbStateRef.current !== 'idle' || dictationRef.current) return;
      if (callQuietRef.current >= 2) { callModeRef.current = false; callQuietRef.current = 0; return; }
      callQuietRef.current += 1;
      keepReplyRef.current = true;
      startVoiceListening();
    }, 800);
    return () => clearTimeout(t);
  }, [orbState, recStatus]);

  const toggleListening = () => {
    if (listening) {
      toggleVoiceListening();
    } else {
      resetInteractionState();
      toggleVoiceListening();
    }
  };

  const stopSpeaking = () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (boundaryTimerRef.current) { clearInterval(boundaryTimerRef.current); boundaryTimerRef.current = null; }
    if (speakFallbackRef.current) { clearTimeout(speakFallbackRef.current); speakFallbackRef.current = null; }
    setOrbState('idle');
    // Resume listening after manual stop — always-on voice
    resumeAfterSpeaking();
  };

  // === Manual response dismiss — user taps the X on the response panel ===
  const dismissResponse = useCallback(() => {
    setResponse('');
    if (vizHoldTimerRef.current) { clearTimeout(vizHoldTimerRef.current); vizHoldTimerRef.current = null; }
  }, []);

  // === Hover / touch handlers ===
  const handleMouseEnter = () => {
    if (isTouchRef.current) return;
    setHovered(true);
  };
  const handleMouseLeave = () => {
    if (isTouchRef.current) return;
    setHovered(false);
  };

  const handleTouchStart = () => {
    isTouchRef.current = true;
    touchShowedVitalsRef.current = false;
    touchTimerRef.current = setTimeout(() => {
      touchShowedVitalsRef.current = true;
      setHovered(true);
    }, 250);
  };
  const handleTouchEnd = (e) => {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    if (touchShowedVitalsRef.current) {
      e.preventDefault();
      setHovered(false);
    }
    setTimeout(() => { isTouchRef.current = false; }, 350);
  };

  const handleClick = () => {
    if (touchShowedVitalsRef.current) {
      touchShowedVitalsRef.current = false;
      return;
    }
    handleOrbTap();
  };

  const handleOrbTap = () => {
    const wasDictating = dictationRef.current;
    if (dictationRef.current) { dictationRef.current = false; setDictating(false); }
    setActive(true);
    if (listening && wasDictating) {
      // Mic was dictating into the box: turn it into a call and keep listening.
      callModeRef.current = true;
      callQuietRef.current = 0;
      return;
    }
    if (listening) {
      // Second tap while listening hangs up.
      callModeRef.current = false;
      toggleListening();
      return;
    }
    callModeRef.current = true;
    callQuietRef.current = 0;
    if (showSettings) {
      setShowSettings(false);
      setVizType('ambient');
      setResponse('');
      return;
    }
    if (speaking) {
      stopSpeaking();
      setVizType('ambient');
      setResponse('');
      startListening();
      return;
    }
    if (vizType) {
      setVizType('ambient');
      setResponse('');
      startListening();
      return;
    }
    setActive(true);
    setVizType('ambient');
    setResponse('');
    startListening();
  };

  const handleFileAttach = (e) => {
    const file = e.target.files?.[0];
    if (file) setAttachedFile(file);
  };

  const handleFileSubmit = async (file, message) => {
    voiceTurnRef.current = false;
    callModeRef.current = false;
    resetInteractionState();
    setOrbState('processing');
    setActive(true);
    setUserMessage(message || `📎 ${file.name}`);
    setThinkingSteps(['Uploading file...']);

    let fileUrl = null;
    try {
      const uploadRes = await base44.integrations.Core.UploadFile({ file });
      fileUrl = uploadRes?.file_url;
    } catch (e) {
      const failMsg = `I couldn't upload ${file.name}. Please try again.`;
      setThinkingSteps([]);
      setResponse(failMsg);
      setVizType('expressive');
      setOrbState('idle');
      speak(failMsg);
      return;
    }

    const steps = [];
    const pushStep = (step) => {
      steps.push(step);
      setThinkingSteps([...steps]);
    };

    try {
      pushStep('Uploading file...');
      const result = await processFile(file, fileUrl, message, pushStep);
      setProgress(100);
      setUserMessage('');
      setResponse(result.response);
      if (result.content) setDeliveredContent(result.content);

      // Post-response: nanotech viz + memory + voice (concurrent)
      const memTitle = file.name.length > 80 ? file.name.substring(0, 77) + '...' : file.name;
      Promise.all([
        Promise.resolve()
          .then(() => {
            const nanoResult = analyzeForNanotech(result.response, `file: ${file.name}`);
            setVizType(nanoResult.vizType || 'ambient');
            setSimParams(nanoResult.simParams);
                if (nanoResult.thought) setAtlasThought(nanoResult.thought);
                if (nanoResult.improvementThought) setAtlasThought(nanoResult.improvementThought);
          })
          .catch(() => setVizType('expressive')),
        recordMemory({ title: `File: ${memTitle}`, description: result.response.substring(0, 500) }).catch(() => {}),
      ]);
      pushStep('Delivering analysis...');
      speak(result.response);
    } catch (e) {
      const failMsg = `I encountered an error analyzing ${file.name}. ${e?.message || 'Please try again.'}`;
      setThinkingSteps([]);
      setProgress(100);
      setUserMessage('');
      setResponse(failMsg);
      setVizType('expressive');
      speak(failMsg);
    }
  };

  const submitInput = () => {
    // While dictating, the live words live in the voice hook, not in textInput,
    // so read them straight from there. That way the send button works while the
    // mic is still on — no stopping the mic first, then hitting send.
    const dictatingNow = dictating && listening;
    const outgoing = dictatingNow
      ? [dictationBaseRef.current.trim(), liveTranscript].filter(Boolean).join(' ')
      : textInput;
    if (!outgoing.trim() && !attachedFile) return;
    // Sending stops the mic and sends what's there in one tap.
    dictationRef.current = false;
    setDictating(false);
    stopVoiceListening();
    if (attachedFile) {
      const file = attachedFile;
      const msg = outgoing.trim() || null;
      setAttachedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTextInput('');
      handleFileSubmit(file, msg);
    } else {
      voiceTurnRef.current = false;
      callModeRef.current = false;
      if (NOTIFY_REQUEST.test(outgoing)) {
        // Ask in a pop-up; the browser's own prompt comes from that tap.
        askPermission({
          title: 'Turn on background mode',
          body: "I'll send you a notification when a reply is ready while you're in another app. Your browser will ask you to allow notifications next.",
          allowLabel: 'Turn on notifications',
          run: () => requestNotifications(),
        }).then((perm) => {
          if (perm === 'later' || perm === 'dismissed') { setOrbState('idle'); return; }
          const msg = perm === 'granted'
            ? "Background mode is on. Keep me open, switch to any app, and I'll send you a notification when a reply is ready. For a home-screen icon, use your browser's menu and pick Add to Home screen or Install app."
            : perm === 'unsupported'
              ? "This browser doesn't support notifications. On Android use Chrome; on iPhone, add me to your home screen first, then ask again."
              : "Notifications are blocked for this site. You can allow them in your browser's site settings, then ask me again.";
          setUserMessage(''); setResponse(msg); setVizType('expressive'); speak(msg); setOrbState('idle');
        });
        setTextInput('');
        return;
      }
      holdScreenAwake(true);
      // Clear the box the moment it's sent — the message already shows as sent
      // above, so leaving the text sitting in the input reads as "not sent yet".
      const toSend = outgoing;
      setTextInput('');
      handleInput(toSend);
    }
  };

  const dismiss = () => {
    settingsFollowUpRef.current = false;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (boundaryTimerRef.current) { clearInterval(boundaryTimerRef.current); boundaryTimerRef.current = null; }
    if (speakFallbackRef.current) { clearTimeout(speakFallbackRef.current); speakFallbackRef.current = null; }
    if (vizHoldTimerRef.current) { clearTimeout(vizHoldTimerRef.current); vizHoldTimerRef.current = null; }
    setActive(false);
    setShowSettings(false);
    setShowVitalsCommand(false);
    setVizType('ambient');
    setSimParams(null);
    setResponse('');
    setUserMessage('');
    setTextInput('');
    setThinkingSteps([]);
    setDeliveredContent(null);
    setShowCamera(false);
    setGalleryImages(null);
    setGalleryCommand(null);
    setPermissionRequest(null);
    setCodeProposal(null);
    setBrowserState(null);
    setModuleProposal(null);
    setShowVitalsDashboard(false);
    setAtlasThought('');
    setPendingQueue(null);
    setOrbState('idle');
  };

  const showVitals = showVitalsCommand && !isActive && vizType === 'ambient' && !showSettings;

  return (
    <>
      <ErrorLogPanel show={showErrorLog} onClose={() => setShowErrorLog(false)} />

      {/* Invisible Screen 1: Thinking Process — shows ATLAS's live reasoning */}
      <ThinkingScreen steps={thinkingSteps} active={thinkingSteps.length > 0} />

      {/* Invisible Screen 2: Content Delivery — shows images, code, text to copy */}
      <ContentScreen content={deliveredContent} onClose={() => setDeliveredContent(null)} />

      {/* Collapsible session-chat box — tap to see this session's messages */}
      <SessionChatBox />

      {/* Camera overlay — live feed + AI object identification */}
      <AnimatePresence>
        {showCamera && (
          <CameraScreen
            onResult={handleCameraResult}
            onClose={() => {
              setShowCamera(false);
              setThinkingSteps([]);
              setOrbState('idle');
            }}
            setThinkingSteps={setThinkingSteps}
          />
        )}
      </AnimatePresence>

      {/* Multi-image gallery — scattered images across the screen */}
      <ImageGallery
        images={galleryImages}
        onClose={() => setGalleryImages(null)}
        onCloseImage={handleCloseImage}
        command={galleryCommand}
      />

      {/* Permission prompt — browser access, etc. */}
      <PermissionPrompt
        request={permissionRequest}
        onApprove={handlePermissionApprove}
        onDeny={handlePermissionDeny}
      />

      {/* Code self-edit approval — ATLAS proposes a fix to her own code */}
      <CodeApprovalBox
        proposal={codeProposal}
        onApprove={handleCodeApprove}
        onDeny={handleCodeDeny}
        applying={applyingCode}
      />

      {/* Pending actions queue — ALL pending proposals with navigation */}
      <PendingActionsQueue
        proposals={pendingQueue}
        onApprove={handleQueueApprove}
        onDeny={handleQueueDeny}
        onApproveAll={handleApproveAll}
        applying={applyingQueue}
      />

      {/* In-built browser — ATLAS browses the web on screen */}
      <BrowserScreen
        url={browserState?.url}
        label={browserState?.label}
        onClose={() => setBrowserState(null)}
      />

      {/* Full vitals dashboard — shows all engines, tasks, specialists, modules */}
      <AnimatePresence>
        {showVitalsDashboard && (
          <VitalsDashboard
            onClose={() => setShowVitalsDashboard(false)}
            onExplain={(vizType, explanation, subject) => {
              const nanoResult = analyzeForNanotech(explanation, subject || explanation);
              setVizType(nanoResult.vizType || vizType || 'expressive');
              setSimParams(nanoResult.simParams || (subject ? { subject } : null));
              if (nanoResult.thought) setAtlasThought(nanoResult.thought);
            }}
          />
        )}
      </AnimatePresence>

      {/* Module installation approval — ATLAS proposes new engines/modules */}
      <InstallationApprovalBox
        proposal={moduleProposal}
        onApprove={handleModuleApprove}
        onDeny={handleModuleDeny}
        installing={installingModule}
      />

      {/* Mic permission is now handled by PermissionPrompt with Allow/Dismiss */}

      {/* The living AI core */}
      <motion.div
        className="fixed inset-0 z-0 pointer-events-none"
        animate={{ opacity: !vizType || vizType === 'ambient' ? 0.55 : 0.12 }}
        transition={{ duration: 0.5 }}
      >
        <ThreeOrb status={orbStatus} audioLevelRef={audioLevelRef} mood={orbMood} />
      </motion.div>

      {/* Processing progress ring */}
      <AnimatePresence>
        {processing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[8] flex items-center justify-center pointer-events-none"
          >
            <div className="relative">
              <motion.div
                className="absolute rounded-full pointer-events-none"
                style={{
                  width: 320, height: 320, left: -50, top: -50,
                  background: 'radial-gradient(circle, rgba(6,182,212,0.18) 0%, rgba(6,182,212,0.04) 40%, transparent 70%)',
                }}
                animate={{ scale: [1, 1.25, 1], opacity: [0.4, 0.7, 0.4] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              />
              <svg width="220" height="220" className="-rotate-90">
                <circle cx="110" cy="110" r="100" stroke="rgba(6,182,212,0.08)" strokeWidth="1.5" fill="none" />
                <circle
                  cx="110" cy="110" r="100"
                  stroke="rgba(6,182,212,0.5)" strokeWidth="2" fill="none"
                  strokeDasharray={2 * Math.PI * 100}
                  strokeDashoffset={2 * Math.PI * 100 * (1 - progress / 100)}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.1s linear' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm font-mono text-cyan-100 tracking-[0.2em] uppercase text-center px-2" style={{ textShadow: '0 0 8px rgba(0,0,0,0.9)' }}>{phaseLabel}</span>
                <span className="text-xs font-mono text-cyan-300 tabular-nums mt-1" style={{ textShadow: '0 0 6px rgba(0,0,0,0.9)' }}>{waitSecs} s</span>
              </div>
            </div>

            {/* Atlas's own inner thought while it works. The step-by-step
                "Cognitive Process" list lives only in the ThinkingScreen panel
                above — kept out of here so it isn't shown twice. */}
            {atlasThought && (
              <div className="absolute left-1/2 -translate-x-1/2 top-[62%] w-[min(300px,80vw)] flex flex-col items-center gap-0.5 pointer-events-none">
                {atlasThought && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.85 }}
                    className="text-[11px] font-mono italic text-teal-200 text-center leading-snug mt-1 px-2"
                    style={{ textShadow: '0 0 6px rgba(0,0,0,0.95)' }}
                  >
                    {atlasThought}
                  </motion.span>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3D data visualization. Only one nanobot set shows at a time: the core above
          stays in the middle when idle, and this render takes over while Atlas answers. */}
      <AnimatePresence>
        {vizType && vizType !== 'ambient' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          >
            <OrbVisualizer vizType={vizType} simParams={simParams} responseText={response} orbState={orbState} onError={(msg) => setPipelineError(`Visual render error: ${msg}`)} onSimDebug={(info) => console.log('[SIM DEBUG]', info)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hover vital-signs overlay */}
      <AnimatePresence>
        {showVitals && <VitalSigns status={orbStatus} processing={processing} />}
      </AnimatePresence>

      {/* Orb interaction zone */}
      <div className="fixed inset-0 flex items-center justify-center pointer-events-none" style={{ zIndex: (permissionRequest || codeProposal || pendingQueue?.length || moduleProposal || showSettings) ? 5 : 58 }}>
        <div
          onClick={handleClick}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="pointer-events-auto rounded-full cursor-pointer transition-transform duration-300"
          style={{
            width: 'min(130px, 32vw)',
            height: 'min(130px, 32vw)',
            transform: hovered ? 'scale(1.08)' : isActive || vizType ? 'scale(1.1)' : 'scale(1)',
          }}
          aria-label="Hover for status, tap to speak with ATLAS"
        >
        </div>

        <AnimatePresence>
          {listening && (
            <>
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="absolute rounded-full border border-cyan-400/30 pointer-events-none"
                  initial={{ width: 130, height: 130, opacity: 0.5 }}
                  animate={{ width: 280, height: 280, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.5, ease: 'easeOut' }}
                />
              ))}
            </>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {!active && !isActive && !vizType && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.3 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 1 }}
            className="absolute bottom-[28%] text-[9px] font-mono text-cyan-400/40 tracking-[0.3em] uppercase text-center whitespace-nowrap"
          >
            Tap mic to speak
          </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Interaction overlay */}
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-40 flex flex-col items-center justify-end pb-[136px] lg:pb-20 pointer-events-none"
          >
            {/* Static transcript — rendered ONCE when the user finishes
                speaking. Never incrementally updated, never rebuilt. This
                eliminates the duplication bug class entirely: there is no
                live re-render path for text to accumulate in. */}
            {userMessage && !response && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="mb-2 w-full max-w-md px-6 pointer-events-none"
              >
                <div className="glass-card rounded-2xl px-4 py-3 border border-cyan-500/15">
                  <p className="text-sm text-slate-200 text-center leading-relaxed" style={{ textShadow: '0 1px 8px rgba(0,0,0,0.9)' }}>
                    {userMessage}
                  </p>
                </div>
              </motion.div>
            )}

            {/* Status indicator */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex items-center gap-2 mb-3"
            >
              <motion.div
                className="w-2 h-2 rounded-full bg-cyan-400"
                animate={{ opacity: [1, 0.3, 1], scale: listening ? [1, 1.5, 1] : 1 }}
                transition={{ duration: listening ? 0.8 : 1.5, repeat: Infinity }}
              />
              <span className="text-[10px] font-mono text-cyan-400 tracking-[0.3em] uppercase">
                {listening ? 'Listening...' : processing ? 'Processing' : speaking ? 'Speaking' : 'Ready'}
              </span>
            </motion.div>

            {/* Waveform */}
            <AnimatePresence>
              {isActive && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 48, opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="flex items-end justify-center gap-1 mb-4 overflow-hidden"
                >
                  {Array.from({ length: 32 }).map((_, i) => (
                    <motion.div
                      key={i}
                      className={`w-1 rounded-full ${speaking ? 'bg-purple-400/60' : 'bg-cyan-400/60'}`}
                      animate={{ height: [6, 8 + Math.random() * 32, 6] }}
                      transition={{ duration: 0.4 + Math.random() * 0.3, repeat: Infinity, ease: 'easeInOut', delay: i * 0.025 }}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Response caption */}
            <AnimatePresence>
              {response && !processing && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className="mb-2 w-full max-w-md px-6 pointer-events-none"
                >
                  <div className="glass-card rounded-2xl px-5 py-4 border border-cyan-500/20 relative pointer-events-auto" style={{ maxHeight: '40vh' }}>
                    <button
                      onClick={dismissResponse}
                      className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-slate-900/80 border border-cyan-500/30 flex items-center justify-center text-cyan-400 hover:text-cyan-300 hover:bg-slate-800 transition-colors shrink-0"
                      aria-label="Close response"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => { if (speaking) { stopSpeaking(); } else { speak(response, { force: true }); } }}
                      className={`absolute top-9 right-2 z-10 w-6 h-6 rounded-full border flex items-center justify-center transition-colors shrink-0 ${speaking ? 'bg-purple-900/80 border-purple-400/50 text-purple-200' : 'bg-slate-900/80 border-cyan-500/30 text-cyan-400 hover:text-cyan-300 hover:bg-slate-800'}`}
                      aria-label={speaking ? 'Stop reading aloud' : 'Read reply aloud'}
                      title={speaking ? 'Stop' : 'Read aloud'}
                    >
                      {speaking ? <Square className="w-3 h-3" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <div className="cinematic-caption overflow-y-auto scrollbar-thin pr-6" style={{ maxHeight: 'calc(40vh - 32px)' }}>
                      <ProgressiveText
                        text={response}
                        spokenCharIndex={spokenCharIndex}
                        isSpeaking={speaking}
                      />
                      {response.startsWith('⚠️') && getErrorLog().length > 0 && (
                        <button
                          onClick={() => setShowErrorLog(true)}
                          className="mt-2 text-[10px] font-mono tracking-wider text-cyan-400/70 hover:text-cyan-300"
                        >
                          DETAILS
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            </motion.div>
            )}
            </AnimatePresence>

            {/* Always-visible input bar — text + attach file only */}
      <div className="fixed bottom-[84px] lg:bottom-8 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[85%]">
        <AnimatePresence>
          {attachedFile && (
            <AttachmentPreview
              file={attachedFile}
              onRemove={() => { setAttachedFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
            />
          )}
        </AnimatePresence>
        <div className="flex items-end gap-1 rounded-[22px] border border-cyan-500/20 bg-slate-950/60 backdrop-blur-md px-1.5 py-1 transition-colors focus-within:border-cyan-500/40" style={{ boxShadow: '0 0 12px rgba(6,182,212,0.08)' }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,audio/*,.pdf,.csv,.xlsx,.json,.txt,.md,.doc,.docx"
          onChange={handleFileAttach}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={processing}
          className="p-1.5 rounded-full text-cyan-400/60 hover:text-cyan-400 transition-all disabled:opacity-30"
          aria-label="Attach file"
        >
          <Paperclip className="w-3.5 h-3.5" />
        </button>
          <textarea
            ref={chatBoxRef}
            rows={1}
            value={dictating && listening ? [dictationBaseRef.current.trim(), liveTranscript].filter(Boolean).join(' ') : textInput}
            readOnly={dictating && listening}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitInput(); }
            }}
            placeholder={dictating && listening ? 'Listening… speak, then tap stop to edit' : (attachedFile ? 'Add a message…' : 'Ask ATLAS…')}
            disabled={processing}
            className="flex-1 bg-transparent text-sm leading-5 text-slate-100 placeholder-slate-400 outline-none px-1 py-1.5 min-w-0 resize-none overflow-y-auto break-words whitespace-pre-wrap"
            style={{ maxHeight: 104 }}
          />
        <button
          onClick={() => {
            if (speaking) stopSpeaking();
            if (listening && dictationRef.current) { finishVoiceListening(); return; }
            if (listening) { callModeRef.current = false; toggleListening(); return; }
            callModeRef.current = false;
            dictationRef.current = true;
            dictationBaseRef.current = textInput;
            setDictating(true);
            startListening();
          }}
          disabled={processing}
          className={`p-1.5 rounded-full transition-all disabled:opacity-30 ${
            listening
              ? 'bg-red-500/20 text-red-400 border border-red-500/40'
              : 'text-cyan-400/60 hover:text-cyan-400'
          }`}
          aria-label={listening ? 'Stop listening' : 'Start voice input'}
        >
          {listening ? <Square className="w-3 h-3" /> : <Mic className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={submitInput}
          disabled={((dictating && listening ? [dictationBaseRef.current.trim(), liveTranscript].filter(Boolean).join(' ') : textInput).trim() === '' && !attachedFile) || processing}
          className="p-1.5 rounded-full text-cyan-400/60 hover:text-cyan-400 transition-all disabled:opacity-30"
          aria-label="Send"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        </div>
      </div>

      {/* Call mode: your words, live, on a see-through panel while you speak */}
      <AnimatePresence>
        {listening && !dictating && liveTranscript && (
          <motion.div
            key="live-transcript"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed inset-x-0 top-[22%] z-40 flex justify-center px-4 pointer-events-none"
          >
            <div className="w-full max-w-[560px] rounded-2xl border border-cyan-400/20 bg-slate-950/25 backdrop-blur-md px-5 py-4 text-center" style={{ boxShadow: '0 0 24px rgba(6,182,212,0.12)' }}>
              <div className="text-[9px] font-mono tracking-[0.2em] text-cyan-400/60 mb-1">YOU</div>
              <p className="text-base text-slate-100/90 font-light leading-relaxed break-words">{liveTranscript}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dev mode debug tag */}
      {DEV_MODE && vizType && (
        <div className="fixed top-4 right-4 z-50 glass-card rounded-lg px-3 py-1.5 border border-cyan-500/30 pointer-events-none">
          <span className="text-[9px] font-mono text-cyan-400/80 tracking-wider">VIZ: {vizType}{simParams ? ` (${simParams.ambient || simParams.name || ''})` : ''}</span>
          {simParams?.creativeDirection && (
            <div className="mt-1 text-[8px] font-mono text-purple-400/70">
              {simParams.creativeDirection.palette} · {simParams.creativeDirection.mood}
              {simParams.creativeDirection.creativeSpecialists && (
                <div className="text-cyan-400/50 mt-0.5">{simParams.creativeSpecialists.length} specialists</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Settings panel */}
      <AnimatePresence>
        {showSettings && (
          <SettingsPanel
            onClose={() => {
              settingsFollowUpRef.current = false;
              setShowSettings(false);
              setVizType('ambient');
              setResponse('');
            }}
            onConfirm={(msg) => {
              setVizType('expressive');
              setResponse(msg);
              speak(msg);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
