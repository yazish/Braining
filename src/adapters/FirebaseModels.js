export async function loadFirebaseModels() {
  const config = await import('../firebase-config.local.js').catch(() => null);
  if (!config) return null;

  const { appCheckSiteKey, firebaseConfig } = config;
  if (!firebaseConfig?.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) return null;

  const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (!localHost && !appCheckSiteKey) return null;

  const [appSdk, appCheckSdk, aiSdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js'),
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js'),
  ]);
  const { initializeApp } = appSdk;
  const { CustomProvider, initializeAppCheck, ReCaptchaEnterpriseProvider } = appCheckSdk;
  const { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, Schema } = aiSdk;

  const app = initializeApp(firebaseConfig);
  let provider;
  if (localHost) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    provider = new CustomProvider({
      async getToken() {
        throw new Error('The App Check debug provider is required on localhost.');
      },
    });
  } else {
    provider = new ReCaptchaEnterpriseProvider(appCheckSiteKey);
  }
  initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: !localHost });

  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const questionSchema = Schema.object({
    properties: {
      verdict: Schema.enumString({ enum: ['YES', 'NO', 'IRRELEVANT'] }),
      pinFact: Schema.string(),
    },
  });
  const theorySchema = Schema.object({ properties: { isSolved: Schema.boolean() } });

  function createModel(schema, mode) {
    return getGenerativeModel(ai, {
      mode,
      inCloudParams: {
        model: 'gemini-3.5-flash-lite',
        generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
      },
      onDeviceParams: { promptOptions: { responseConstraint: schema } },
    });
  }

  return {
    questions: createModel(questionSchema, InferenceMode.PREFER_ON_DEVICE),
    theories: createModel(theorySchema, InferenceMode.PREFER_IN_CLOUD),
  };
}
