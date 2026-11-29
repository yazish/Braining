const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
let appCheckContext;

export function isLocalHost() {
  return LOCAL_HOSTS.includes(location.hostname);
}

export function loadFirebaseAppCheck() {
  appCheckContext ??= initialize().catch((error) => {
    appCheckContext = undefined;
    throw error;
  });
  return appCheckContext;
}

async function initialize() {
  const config = await import('../firebase-config.local.js').catch(() => null);
  const { appCheckSiteKey, firebaseConfig } = config ?? {};
  if (!firebaseConfig?.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) return null;

  const local = isLocalHost();
  if (!local && !appCheckSiteKey) return null;

  const [{ initializeApp }, appCheckSdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js'),
  ]);
  const { CustomProvider, getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } = appCheckSdk;

  const app = initializeApp(firebaseConfig);
  let provider;
  if (local) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    provider = new CustomProvider({
      async getToken() {
        throw new Error('The App Check debug provider is required on localhost.');
      },
    });
  } else {
    provider = new ReCaptchaEnterpriseProvider(appCheckSiteKey);
  }
  const appCheck = initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: !local });
  return {
    app,
    async getToken() {
      return (await getToken(appCheck)).token;
    },
  };
}
