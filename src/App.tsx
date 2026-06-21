import { useState, useEffect } from 'react';
import { supabase, getSupabaseClient, parseSessionFromUrl, subscribeToConfigChanges, initializeSupabaseFromBackend } from './lib/supabase';
import { LoginPage } from './components/LoginPage';
import { FoodFixMain } from './components/FoodFixMain';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [configVersion, setConfigVersion] = useState(0);

  // Re-subscribe and re-fetch whenever the Supabase credentials are changed dynamically in the UI
  useEffect(() => {
    const unsub = subscribeToConfigChanges(() => {
      setConfigVersion(v => v + 1);
    });
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    let authSub: any = null;

    const fetchSessionAndListen = async () => {
      // Initialize configuration from server's environmental variables
      await initializeSupabaseFromBackend();

      // First, check if there are redirected access/refresh tokens in the URL parameters or hash
      let initialSession = await parseSessionFromUrl();
      
      const client = getSupabaseClient();
      try {
        if (!initialSession) {
          const { data: { session: currentSession } } = await client.auth.getSession();
          initialSession = currentSession;
        }
        if (active) {
          setSession(initialSession);
        }
      } catch (err) {
        console.warn('Initial session lookup failed:', err);
      } finally {
        if (active) {
          setLoading(false);
        }
      }

      // Live subscription to auth events (login, logout, token refresh, etc.) on the ACTIVE client
      try {
        const { data: { subscription } } = client.auth.onAuthStateChange((_event, freshSession) => {
          if (active) {
            setSession(freshSession);
            if (freshSession) {
              setIsGuest(false); // Disable guest state if user signs in
            }
          }
        });
        authSub = subscription;
      } catch (err) {
        console.error('Failed to subscribe to auth state changes:', err);
      }
    };

    fetchSessionAndListen();

    return () => {
      active = false;
      if (authSub && typeof authSub.unsubscribe === 'function') {
        authSub.unsubscribe();
      }
    };
  }, [configVersion]);

  const handleLoginSuccess = (userSession: any) => {
    setSession(userSession);
    setIsGuest(false);
  };

  const handleExploreAsGuest = () => {
    setIsGuest(true);
  };

  const handleSignOut = async () => {
    const client = getSupabaseClient();
    try {
      await client.auth.signOut();
    } catch (e) {
      console.error(e);
    }
    setSession(null);
    setIsGuest(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center font-sans">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4" />
        <h3 className="text-sm font-bold text-slate-700 tracking-tight">Synchronizing credentials...</h3>
        <p className="text-xs text-slate-400 mt-1">Please wait while we establish database connection</p>
      </div>
    );
  }

  // If we don't have a session AND they haven't explicitly chosen to browse as guest, show the Login screen
  if (!session && !isGuest) {
    return (
      <LoginPage 
        onLoginSuccess={handleLoginSuccess} 
        onExploreAsGuest={handleExploreAsGuest} 
      />
    );
  }

  return (
    <FoodFixMain 
      session={session} 
      onSignOut={handleSignOut} 
      onTriggerLogin={() => setIsGuest(false)} // Sets guest to false, redirecting them to LoginPage
    />
  );
}
