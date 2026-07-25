/**
 * Hacking Tool Runner — extracted from PersistentOrb to keep it lean.
 * Runs crypto/encoding, network recon, and security audit tools.
 */
import { detectHackingTool, executeHackingTool } from '@/lib/hackingTools';

export async function runHackingTool(text, ctx) {
  const {
    setThinkingSteps, setProgress, setUserMessage, setResponse,
    setDeliveredContent, setVizType, setSimParams, setAtlasThought,
    setTextInput, speak, analyzeForNanotech, recordMemory,
  } = ctx;

  const hackingTool = detectHackingTool(text);
  if (!hackingTool) return null;

  const steps = [];
  const pushStep = (step) => { steps.push(step); setThinkingSteps([...steps]); };

  pushStep('Initializing hacking tool...');

  try {
    const hackResult = await executeHackingTool(text, hackingTool, pushStep);
    if (hackResult) {
      setProgress(100);
      setUserMessage('');
      setResponse(hackResult.response);
      if (hackResult.content) setDeliveredContent(hackResult.content);

      Promise.all([
        Promise.resolve()
          .then(() => {
            const nanoResult = analyzeForNanotech(hackResult.response, text);
            setVizType(nanoResult.vizType || 'ambient');
            setSimParams(nanoResult.simParams);
            if (nanoResult.thought) setAtlasThought(nanoResult.thought);
            if (nanoResult.improvementThought) setAtlasThought(nanoResult.improvementThought);
          })
          .catch(() => setVizType('expressive')),
        recordMemory({ title: text.length > 80 ? text.substring(0, 77) + '...' : text, description: hackResult.response.substring(0, 500) }).catch(() => {}),
      ]);
      pushStep('Delivering analysis...');
      speak(hackResult.response);
      setTextInput('');
      return true;
    }
  } catch (e) {
    // Hacking tool failed — fall through to main pipeline
  }

  return null;
}