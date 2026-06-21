import React, { useState, useEffect } from 'react';
import { 
  getSupabaseClient, 
  isSupabaseConfigured, 
  saveSupabaseCredentials, 
  clearSupabaseCredentials,
  getAuthRedirectUrl
} from '../lib/supabase';
import { 
  Mail, 
  Lock, 
  Key,
  Eye, 
  EyeOff, 
  AlertCircle, 
  CheckCircle, 
  ArrowRight, 
  Settings, 
  Database, 
  UserPlus, 
  LogIn, 
  Compass,
  Sparkles,
  HelpCircle,
  X,
  User
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LoginPageProps {
  onLoginSuccess: (session: any) => void;
  onExploreAsGuest?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onExploreAsGuest }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Custom states for feedback alerts
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Manual Supabase Credentials input drawer
  const [showConfig, setShowConfig] = useState(false);
  const [tempUrl, setTempUrl] = useState('');
  const [tempKey, setTempKey] = useState('');
  const [tempRedirectUrl, setTempRedirectUrl] = useState('');
  const [isConfigured, setIsConfigured] = useState(isSupabaseConfigured());

  const getErrorTroubleshootingHint = (msg: string): string | null => {
    const errorText = msg.toLowerCase();
    
    if (errorText.includes('confirm') || errorText.includes('not confirmed') || errorText.includes('verification')) {
      return 'Newly created Supabase accounts require Email Verification by default. Please click the verification link in your email inbox, OR go to your Supabase Project Dashboard -> Authentication -> Providers -> Email, and toggle OFF "Confirm email" to enable instant, verification-free signups and logins.';
    }
    
    if (errorText.includes('api key') || errorText.includes('unconfigured') || errorText.includes('not configured')) {
      return 'Your Supabase configuration is missing or incorrect. Click the Gear icon (⚙️) at the top right to paste your live Supabase URL and Anon Key.';
    }
    
    if (errorText.includes('fetch') || errorText.includes('network') || errorText.includes('cors')) {
      return 'Connection failed. Please verify that your Supabase URL in the configuration looks exactly like "https://your-id.supabase.co" with no typos or extra spaces, and check your internet connection.';
    }
    
    if (errorText.includes('invalid credentials') || errorText.includes('invalid_grant') || errorText.includes('invalid username')) {
      return 'The email or password you entered is incorrect. Double-check your spelling, or toggle to the "Sign Up" tab below to create a brand new account.';
    }
    
    return null;
  };

  // Populate config fields when config drawer opens
  useEffect(() => {
    if (showConfig) {
      setTempUrl(localStorage.getItem('FOODFIX_SUPABASE_URL') || '');
      setTempKey(localStorage.getItem('FOODFIX_SUPABASE_ANON_KEY') || '');
      setTempRedirectUrl(getAuthRedirectUrl());
    }
  }, [showConfig]);

  // Check if session already exists
  useEffect(() => {
    const checkSession = async () => {
      const client = getSupabaseClient();
      try {
        const { data: { session } } = await client.auth.getSession();
        if (session) {
          onLoginSuccess(session);
        }
      } catch (err) {
        console.warn('Session check failed:', err);
      }
    };
    if (isConfigured) {
      checkSession();
    }
  }, [isConfigured, onLoginSuccess]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please fill in all email and password fields.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password should be at least 6 characters long.');
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    const client = getSupabaseClient();

    try {
      if (isSignUp) {
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password: password,
          options: {
            emailRedirectTo: getAuthRedirectUrl(),
          }
        });

        if (error) throw error;

        // In Supabase, if email confirmation is turned on, the user is created but can't login yet
        if (data?.user && !data.session) {
          setSuccessMsg('Sign up successful! Please check your email for confirmation link.');
        } else if (data?.session) {
          setSuccessMsg('Sign up successful and logged in!');
          setTimeout(() => {
            onLoginSuccess(data.session);
          }, 1000);
        } else {
          setSuccessMsg('Registration submitted successfully.');
        }
      } else {
        const { data, error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password: password,
        });

        if (error) throw error;

        if (data?.session) {
          setSuccessMsg('Successfully signed in! Redirecting...');
          setTimeout(() => {
            onLoginSuccess(data.session);
          }, 1000);
        } else {
          setErrorMsg('Unable to retrieve authentication session. Under review.');
        }
      }
    } catch (err: any) {
      console.error('Authentication Error:', err);
      setErrorMsg(err.message || 'An unknown error occurred during authentication.');
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthLogin = async (provider: 'google' | 'github') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    const client = getSupabaseClient();
    try {
      const redirectUrl = getAuthRedirectUrl();
      const { data, error } = await client.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: redirectUrl,
          flowType: 'implicit'
        } as any
      });
      if (error) throw error;
    } catch (err: any) {
      console.error('OAuth Login Error:', err);
      setErrorMsg(err.message || `An error occurred initializing ${provider} login.`);
    } finally {
      setLoading(false);
    }
  };

  const handleAnonymousLogin = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    const client = getSupabaseClient();
    try {
      const { data, error } = await client.auth.signInAnonymously();
      if (error) throw error;
      
      if (data?.session) {
        setSuccessMsg('Successfully signed in as Guest! Redirecting to dashboard...');
        setTimeout(() => {
          onLoginSuccess(data.session);
        }, 1000);
      } else {
        setErrorMsg('Unable to retrieve an anonymous guest session.');
      }
    } catch (err: any) {
      console.error('Anonymous Login Error:', err);
      setErrorMsg(err.message || 'An error occurred during anonymous sign-in. Make sure Anonymous Sign-in is enabled in your Supabase dashboard Auth configuration.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempUrl.trim() || !tempKey.trim()) {
      alert('Please enter both Supabase Project URL and Anon Key.');
      return;
    }

    try {
      saveSupabaseCredentials(tempUrl.trim(), tempKey.trim(), tempRedirectUrl.trim() || undefined);
      setIsConfigured(true);
      setShowConfig(false);
      setSuccessMsg('Supabase credentials and redirect settings configured successfully!');
      setErrorMsg(null);
    } catch (err: any) {
      alert('Error saving config: ' + err.message);
    }
  };

  const handleClearConfig = () => {
    if (confirm('Are you sure you want to clear the locally saved Supabase configuration?')) {
      clearSupabaseCredentials();
      setIsConfigured(false);
      setErrorMsg('Config cleared. Please configure or set environment variables to log in.');
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white text-slate-800 font-sans">
      {/* Visual Splash Panel (Takes 5 columns on desktop) */}
      <div className="hidden lg:flex lg:col-span-5 relative bg-slate-950 items-center justify-center p-12 overflow-hidden select-none">
        {/* Background Decorative Gradient Light */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-orange-500/25 rounded-full filter blur-[120px] pointer-events-none animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-rose-500/15 rounded-full filter blur-[120px] pointer-events-none"></div>
        
        {/* Decorative Grid Panel */}
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none"></div>

        <div className="relative text-center max-w-sm z-10">
          <div className="inline-flex p-3 rounded-3xl bg-orange-500/10 border border-orange-500/20 text-orange-500 mb-6 shadow-inner">
            <Sparkles size={32} className="animate-spin-slow" />
          </div>
          <h1 className="text-4xl font-black text-white tracking-tight leading-none mb-4">
            Food<span className="text-orange-500">Fix</span>
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed mb-8">
            Your instant portal to local culinary wonders. Experience the ultimate food delivery ecosystem powered by predictive AI support triage.
          </p>

          {/* Interactive Feature Bullet List */}
          <div className="space-y-4 text-left border-t border-slate-900 pt-8 mt-4">
            <div className="flex gap-3">
              <div className="p-1 rounded-lg bg-orange-500/10 text-orange-400 mt-1 h-fit">
                <CheckCircle size={14} />
              </div>
              <div>
                <h4 className="text-white text-xs font-bold">Secure Account Infrastructure</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Automated identity checks and strict session authorization.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="p-1 rounded-lg bg-orange-500/10 text-orange-400 mt-1 h-fit">
                <CheckCircle size={14} />
              </div>
              <div>
                <h4 className="text-white text-xs font-bold">Intelligent Triage & Chat Support</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Send direct images of order items to dynamically evaluate claims.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Input Interaction Panel (Takes 7 columns on desktop) */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-12 md:px-16 lg:px-24 bg-slate-50 relative">
        
        {/* Top bar indicators */}
        <div className="absolute top-6 right-6 flex items-center gap-3.5">
          {isConfigured ? (
            <div className="flex items-center gap-1.5 py-1.5 px-3 bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-full border border-emerald-100 uppercase tracking-wider shadow-sm">
              <CheckCircle size={12} />
              Supabase Active
            </div>
          ) : (
            <div className="flex items-center gap-1.5 py-1.5 px-3 bg-orange-50 text-orange-700 text-[10px] font-bold rounded-full border border-orange-100 uppercase tracking-wider shadow-sm">
              <AlertCircle size={12} />
              Auth Idle
            </div>
          )}

          <button 
            type="button"
            onClick={() => setShowConfig(!showConfig)}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-slate-800 hover:border-slate-300 transition shadow-sm cursor-pointer"
            title="Database Configuration"
          >
            <Settings size={16} />
          </button>
        </div>

        {/* Brand identity for mobile/tablet */}
        <div className="lg:hidden flex items-center gap-2.5 mb-10">
          <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center font-bold text-white text-md">
            FF
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Food<span className="text-orange-500">Fix</span></h2>
        </div>

        <div className="max-w-[420px] w-full mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-2">
              {isSignUp ? 'Create your account' : 'Welcome back'}
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              {isSignUp 
                ? 'Join thousands of foodies ordering premium delicacies today.' 
                : 'Enter your credentials to manage your orders. (Powered by Supabase DB)'
              }
            </p>
          </div>

          {/* Feedback alerts */}
          <AnimatePresence mode="wait">
            {errorMsg && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-4 mb-6 rounded-2xl bg-rose-50 border border-rose-100/80 text-rose-700 text-xs flex flex-col gap-2 shadow-sm"
              >
                <div className="flex gap-3 items-start">
                  <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-500" />
                  <span className="font-semibold">{errorMsg}</span>
                </div>
                {getErrorTroubleshootingHint(errorMsg) && (
                  <div className="mt-1 pb-1 pt-2 border-t border-rose-100/50 text-[10px] text-rose-600/90 leading-relaxed font-medium">
                    <span className="font-bold text-rose-700 block mb-0.5">💡 Troubleshooting Tip:</span>
                    {getErrorTroubleshootingHint(errorMsg)}
                  </div>
                )}
              </motion.div>
            )}

            {successMsg && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="p-3.5 mb-6 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs flex gap-3 items-start"
              >
                <CheckCircle size={16} className="mt-0.5 shrink-0" />
                <span>{successMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Configuration Alert Callout if Not Configured */}
          {!isConfigured && !showConfig && (
            <div className="p-4 mb-6 rounded-2xl bg-yellow-50 border border-yellow-100 text-yellow-800 text-xs space-y-2.5 shadow-sm">
              <div className="flex gap-2 font-bold items-center">
                <Database size={15} />
                Supabase Connection Unconfigured
              </div>
              <p className="text-[11px] leading-relaxed opacity-90">
                To enable live user authentication, configure your Supabase Credentials via the settings wheel icon in the top right, or click the button below. Let's get integrated!
              </p>
              <button 
                onClick={() => setShowConfig(true)}
                className="bg-yellow-600 hover:bg-yellow-700 text-white px-3.5 py-1.5 rounded-xl font-bold transition text-[10px] cursor-pointer"
              >
                Setup Supabase Database Now
              </button>
            </div>
          )}

          {/* Sign In / Sign Up Form */}
          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Email Address</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail size={16} />
                </div>
                <input 
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full bg-white border border-slate-200 rounded-2xl py-3.5 pl-11 pr-4 text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock size={16} />
                </div>
                <input 
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignUp ? 'Choose secure password' : 'Enter your password'}
                  className="w-full bg-white border border-slate-200 rounded-2xl py-3.5 pl-11 pr-11 text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Confirm Password (only for Sign up) */}
            {isSignUp && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="pt-1">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">Confirm Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Key size={16} />
                    </div>
                    <input 
                      type={showPassword ? 'text' : 'password'}
                      required={isSignUp}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat your password"
                      className="w-full bg-white border border-slate-200 rounded-2xl py-3.5 pl-11 pr-4 text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none transition"
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {/* Login button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-slate-300 text-white font-bold py-3.5 px-4 rounded-2xl text-xs transition flex justify-center items-center gap-2.5 shadow-md hover:shadow-lg hover:translate-y-[-1px] active:translate-y-[0px] cursor-pointer mt-6"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  {isSignUp ? <UserPlus size={16} /> : <LogIn size={16} />}
                  <span>{isSignUp ? 'Create free account' : 'Sign into account'}</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          {/* Social separation divider */}
          <div className="relative my-6 select-none">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200"></div>
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest text-slate-400">
              <span className="bg-slate-50 px-3">or authenticate via</span>
            </div>
          </div>

          {/* Social OAuth Buttons */}
          <div className="space-y-3 mb-6">
            <button
              type="button"
              disabled={loading || !isConfigured}
              onClick={() => handleOAuthLogin('google')}
              className="w-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold py-3 px-4 rounded-2xl text-xs transition flex justify-center items-center gap-2.5 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 5.04c1.62 0 3.08.56 4.22 1.64l3.16-3.16C17.47 1.7 14.93 1 12 1 7.24 1 3.23 3.73 1.34 7.7a10.96 10.96 0 0 0 0 8.6c1.89 3.97 5.9 6.7 10.66 6.7 5.86 0 10.51-4 10.51-10.5h-10.5V5.04z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              disabled={loading || !isConfigured}
              onClick={() => handleOAuthLogin('github')}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-4 rounded-2xl text-xs transition flex justify-center items-center gap-2.5 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>
              </svg>
              <span>Continue with GitHub</span>
            </button>

            <button
              type="button"
              disabled={loading || !isConfigured}
              onClick={handleAnonymousLogin}
              className="w-full bg-orange-50/50 hover:bg-orange-100 border border-orange-200/50 text-orange-700 font-bold py-3.5 px-4 rounded-2xl text-xs transition flex justify-center items-center gap-2.5 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <User size={16} className="text-orange-500" />
              <span>Continue as Guest / Sign In Anonymously</span>
            </button>

            {isConfigured && (
              <div className="p-2 border border-slate-200/60 bg-white rounded-xl text-center text-[10px] text-slate-400 font-medium">
                Authorized Redirect URI:<br/>
                <code className="text-orange-600 font-bold bg-slate-50 border border-slate-100 px-1 py-0.5 rounded select-all font-mono inline-block mt-1 break-all">{getAuthRedirectUrl()}</code>
              </div>
            )}
          </div>

          {/* Selector tab switch link */}
          <div className="text-center mt-6 text-xs text-slate-500 font-medium">
            {isSignUp ? 'Already have an account? ' : "New here? "}
            <button 
              onClick={() => {
                setIsSignUp(!isSignUp);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className="font-bold text-orange-500 hover:underline cursor-pointer"
            >
              {isSignUp ? 'Sign In' : 'Create Free Account'}
            </button>
          </div>

          {/* Explore as Guest Option */}
          {onExploreAsGuest && (
            <div className="mt-8 pt-6 border-t border-slate-200 text-center">
              <button 
                onClick={onExploreAsGuest}
                className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition py-2 px-4 rounded-xl border border-slate-205 bg-white hover:bg-slate-100 shadow-sm cursor-pointer"
              >
                <Compass size={14} className="text-orange-500" />
                Browse as Guest
              </button>
            </div>
          )}
        </div>

        {/* Settings modal/drawer overlay fallback */}
        <AnimatePresence>
          {showConfig && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center p-4 z-40"
            >
              <motion.div
                initial={{ scale: 0.95 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.95 }}
                className="bg-white rounded-3xl p-6 shadow-2xl w-full max-w-[430px]"
              >
                <div className="flex justify-between items-center pb-4 border-b border-slate-100 mb-5">
                  <div className="flex items-center gap-2">
                    <Database className="text-orange-500" size={18} />
                    <h3 className="font-bold text-sm text-slate-800">Supabase Connection Settings</h3>
                  </div>
                  <button 
                    onClick={() => setShowConfig(false)}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-50 transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleSaveConfig} className="space-y-4">
                  <div className="text-[11px] leading-relaxed text-slate-500 bg-slate-50 p-3.5 rounded-xl border border-slate-100 flex flex-col gap-2">
                    <div className="flex gap-2 items-center">
                      <HelpCircle className="text-orange-500 shrink-0" size={14} />
                      <span className="font-bold text-slate-700">Storage Location</span>
                    </div>
                    <p className="text-[10px] leading-relaxed">
                      These keys will be saved locally inside your secure browser Web Storage, overriding code-level database defaults dynamically.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Supabase URL (Project Link)</label>
                    <input 
                      required
                      value={tempUrl}
                      onChange={(e) => setTempUrl(e.target.value)}
                      placeholder="https://your-project-id.supabase.co"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none transition font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Supabase Public Anon Key</label>
                    <textarea 
                      required
                      rows={3}
                      value={tempKey}
                      onChange={(e) => setTempKey(e.target.value)}
                      placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none transition font-mono resize-none leading-relaxed"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest">Authorized Redirect URI</label>
                      <button 
                        type="button"
                        onClick={() => setTempRedirectUrl(window.location.origin)}
                        className="text-[9px] text-orange-500 hover:text-orange-600 font-bold hover:underline"
                      >
                        Use Direct Origin
                      </button>
                    </div>
                    <input 
                      value={tempRedirectUrl}
                      onChange={(e) => setTempRedirectUrl(e.target.value)}
                      placeholder="https://ai.studio/apps/49013da4-332c-4032-8a20-3e9d65d750ad"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3.5 text-xs focus:ring-1 focus:ring-orange-500 focus:border-orange-500 outline-none transition font-mono"
                    />
                    <div className="text-[9px] leading-relaxed text-slate-400 mt-1.5 space-y-1">
                      <p>
                        • <strong>For Social Logins (Google/GitHub)</strong>: Make sure <code>{tempRedirectUrl || 'https://ai.studio/apps/49013da4-332c-4032-8a20-3e9d65d750ad'}</code> is added under <span className="underline">Authentication</span> → <span className="underline">Redirect URLs</span> inside your Supabase dashboard.
                      </p>
                      <p>
                        • <strong>Iframe Recommendation</strong>: If testing redirects, click "New Tab" in the top-right corner of AI Studio, and configure <code>{window.location.origin}</code> as your redirect URL for instant token exchange.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2.5 pt-2">
                    <button
                      type="submit"
                      className="flex-grow bg-slate-900 hover:bg-slate-800 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer"
                    >
                      Save & Apply Config
                    </button>
                    {isConfigured && (
                      <button
                        type="button"
                        onClick={handleClearConfig}
                        className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 font-bold px-4 py-2.5 rounded-xl text-xs transition cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
