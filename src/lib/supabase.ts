import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Safe and robust environment variable retrieval with strict fallback chain
export const getEnvironmentValue = (key: string): string => {
  // 1. Read from process.env first (with safety checks for browser/edge environments)
  try {
    if (typeof process !== 'undefined' && process.env) {
      const val = process.env[key] || process.env[`VITE_${key}`];
      if (val) return val.trim();
    }
  } catch (err) {}

  // 2. Read from bundler-defined import.meta.env
  try {
    const metaEnv = (import.meta as any).env;
    if (metaEnv) {
      const val = metaEnv[key] || metaEnv[`VITE_${key}`];
      if (val) return val.trim();
    }
  } catch (err) {}

  // 3. Fallback to global windows environment & secrets window
  try {
    if (typeof window !== 'undefined') {
      const win = window as any;
      
      // Check direct window property
      const directVal = win[key] || win[`VITE_${key}`];
      if (directVal) return String(directVal).trim();
      
      // Check window.process?.env
      const winProcessVal = win.process?.env?.[key] || win.process?.env?.[`VITE_${key}`];
      if (winProcessVal) return String(winProcessVal).trim();

      // Check window.env
      if (win.env) {
        const envVal = win.env[key] || win.env[`VITE_${key}`];
        if (envVal) return String(envVal).trim();
      }

      // Check window.__env__
      if (win.__env__) {
        const env__Val = win.__env__[key] || win.__env__[`VITE_${key}`];
        if (env__Val) return String(env__Val).trim();
      }
    }
  } catch (err) {}

  return '';
};

// Retrieve values from environment or fallback storage
let supabaseUrl = getEnvironmentValue('SUPABASE_URL') || '';
let supabaseAnonKey = getEnvironmentValue('SUPABASE_ANON_KEY') || '';


// Let's also check localStorage so that users can configure it dynamically in the browser if they haven't set up env variables yet!
if (typeof window !== 'undefined') {
  const localUrl = localStorage.getItem('FOODFIX_SUPABASE_URL');
  const localKey = localStorage.getItem('FOODFIX_SUPABASE_ANON_KEY');
  if (localUrl) supabaseUrl = localUrl;
  if (localKey) supabaseAnonKey = localKey;
}

let client: SupabaseClient | null = null;
if (supabaseUrl && supabaseAnonKey) {
  try {
    client = createClient(supabaseUrl, supabaseAnonKey);
  } catch (err) {
    console.error('Error creating Supabase client:', err);
  }
}

export const getSupabaseClient = (): SupabaseClient => {
  if (client) return client;
  
  // Re-attempt client creation in case localStorage was recently set
  if (typeof window !== 'undefined') {
    const localUrl = localStorage.getItem('FOODFIX_SUPABASE_URL');
    const localKey = localStorage.getItem('FOODFIX_SUPABASE_ANON_KEY');
    if (localUrl && localKey) {
      try {
        client = createClient(localUrl, localKey);
        return client;
      } catch (err) {
        console.error('Error creating Supabase client from localStorage:', err);
      }
    }
  }

  // Return structured dummy fallback to prevent application crashes
  return {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithPassword: async () => ({ data: { user: null, session: null }, error: new Error('Supabase URL/Key is not configured.') }),
      signUp: async () => ({ data: { user: null, session: null }, error: new Error('Supabase URL/Key is not configured.') }),
      signOut: async () => ({ error: null }),
      signInWithOAuth: async () => ({ data: null, error: new Error('Supabase URL/Key is not configured.') }),
    },
  } as unknown as SupabaseClient;
};

export const getAuthRedirectUrl = (): string => {
  if (typeof window !== 'undefined') {
    const savedRedirect = localStorage.getItem('FOODFIX_SUPABASE_REDIRECT_URL');
    if (savedRedirect) return savedRedirect;
  }
  return 'https://ai.studio/apps/49013da4-332c-4032-8a20-3e9d65d750ad';
};

type ConfigChangeListener = () => void;
const configListeners = new Set<ConfigChangeListener>();

export const subscribeToConfigChanges = (listener: ConfigChangeListener) => {
  configListeners.add(listener);
  return () => {
    configListeners.delete(listener);
  };
};

const notifyConfigChanges = () => {
  configListeners.forEach(listener => {
    try {
      listener();
    } catch (err) {
      console.error('Error in config listener:', err);
    }
  });
};

export const saveSupabaseCredentials = (url: string, key: string, redirectUrl?: string) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('FOODFIX_SUPABASE_URL', url.trim());
    localStorage.setItem('FOODFIX_SUPABASE_ANON_KEY', key.trim());
    if (redirectUrl) {
      localStorage.setItem('FOODFIX_SUPABASE_REDIRECT_URL', redirectUrl.trim());
    } else {
      localStorage.removeItem('FOODFIX_SUPABASE_REDIRECT_URL');
    }
    // Re-initialize client
    try {
      client = createClient(url.trim(), key.trim());
    } catch (e) {
      console.error(e);
    }
    notifyConfigChanges();
  }
};

export const clearSupabaseCredentials = () => {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('FOODFIX_SUPABASE_URL');
    localStorage.removeItem('FOODFIX_SUPABASE_ANON_KEY');
    localStorage.removeItem('FOODFIX_SUPABASE_REDIRECT_URL');
    client = null;
    notifyConfigChanges();
  }
};

export const isSupabaseConfigured = (): boolean => {
  return !!client || (typeof window !== 'undefined' && !!localStorage.getItem('FOODFIX_SUPABASE_URL') && !!localStorage.getItem('FOODFIX_SUPABASE_ANON_KEY'));
};

let backendConfigAttempted = false;

export const initializeSupabaseFromBackend = async (): Promise<boolean> => {
  // If we already have user-saved credentials locally, prioritize those
  if (typeof window !== 'undefined') {
    const localUrl = localStorage.getItem('FOODFIX_SUPABASE_URL');
    const localKey = localStorage.getItem('FOODFIX_SUPABASE_ANON_KEY');
    if (localUrl && localKey) {
      if (!client) {
        try {
          client = createClient(localUrl, localKey);
        } catch (err) {
          console.error('Error creating user Supabase client:', err);
        }
      }
      return !!client;
    }
  }

  if (backendConfigAttempted) {
    return !!client;
  }
  backendConfigAttempted = true;

  // Otherwise, request from the server environment
  try {
    const res = await fetch('/api/supabase-config');
    if (res.ok) {
      const data = await res.json();
      if (data.supabaseUrl && data.supabaseAnonKey) {
        console.log('Discovered and loaded Supabase credentials from server configuration');
        client = createClient(data.supabaseUrl, data.supabaseAnonKey);
        // Do NOT call notifyConfigChanges() here to prevent infinite React render loops
        return true;
      }
    }
  } catch (err) {
    console.warn('Backend Supabase config check unavailable:', err);
  }
  return !!client;
};

export const parseSessionFromUrl = async (): Promise<any | null> => {
  if (typeof window === 'undefined') return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.substr(1));

    const accessToken = hashParams.get('access_token') || params.get('access_token');
    const refreshToken = hashParams.get('refresh_token') || params.get('refresh_token');

    if (accessToken && refreshToken) {
      console.log('Parsed active access/refresh credentials from URL redirects');
      const client = getSupabaseClient();
      const { data, error } = await client.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken
      });
      if (error) {
        console.error('Failed to set session with parsed tokens:', error);
        return null;
      }

      // Clean up search parameters or hashes from history to avoid repeating token processing
      try {
        if (window.history && window.history.replaceState) {
          const newSearch = params.toString()
            .replace(/(access_token|refresh_token|expires_in|token_type|type|provider_token|provider_refresh_token)=[^&]*/g, '')
            .replace(/^&+|&+$/g, '')
            .replace(/&&+/g, '&');
          const finalSearch = newSearch ? `?${newSearch}` : '';
          window.history.replaceState(null, '', window.location.pathname + finalSearch);
        }
      } catch (cleanErr) {
        console.warn('Unable to clean URL from history:', cleanErr);
      }
      return data.session;
    }
  } catch (err) {
    console.error('Error parsing session tokens from URL:', err);
  }
  return null;
};

// Export a Proxy that dynamically routes all calls to the active client
export const supabase = new Proxy({} as SupabaseClient, {
  get(target, prop, receiver) {
    const activeClient = getSupabaseClient();
    return Reflect.get(activeClient, prop, receiver);
  }
});

