import { loadFirebaseAppCheck } from './FirebaseAppCheck.js';

export async function loadOnDeviceQuestionModel() {
  if (typeof globalThis.LanguageModel?.availability !== 'function') return null;

  const appCheck = await loadFirebaseAppCheck();
  if (!appCheck) return null;

  const { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, Schema } =
    await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js');
  const ai = getAI(appCheck.app, { backend: new GoogleAIBackend() });
  const responseConstraint = Schema.object({
    properties: {
      verdict: Schema.enumString({ enum: ['YES', 'NO', 'DEFER'] }),
      evidence: Schema.string(),
    },
  });
  return getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: { promptOptions: { responseConstraint } },
  });
}
