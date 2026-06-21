import React from 'react';
import { categories, foodItems } from '../data';
import { SearchBar } from './SearchBar';
import { FoodGrid } from './FoodGrid';
import { SupportChat } from './SupportChat';
import { LogOut, LogIn, User, Sparkles, Compass } from 'lucide-react';

interface FoodFixMainProps {
  session?: any;
  onSignOut?: () => void;
  onTriggerLogin?: () => void;
}

export const FoodFixMain: React.FC<FoodFixMainProps> = ({ session, onSignOut, onTriggerLogin }) => {
  const userEmail = session?.user?.email || '';
  const userInitials = userEmail ? userEmail.slice(0, 2).toUpperCase() : '';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 font-sans">
      {/* Premium Navbar */}
      <nav className="bg-white border-b border-slate-100 py-4 px-8 flex justify-between items-center sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center font-bold text-white text-md shadow-md shadow-orange-500/20">
            FF
          </div>
          <h1 className="text-2xl font-black text-orange-500 tracking-tight">
            Food<span className="text-slate-800">Fix</span>
          </h1>
        </div>

        {/* User profile / Guest login bar */}
        <div className="flex items-center gap-4">
          {session ? (
            <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 pl-3 pr-2 py-1.5 rounded-2xl">
              <div className="flex flex-col items-end">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Account Active</span>
                <span className="text-xs font-bold text-slate-700 max-w-[150px] truncate">{userEmail}</span>
              </div>
              <div className="w-8 h-8 rounded-xl bg-slate-900 text-white font-bold flex items-center justify-center text-xs shadow-inner">
                {userInitials}
              </div>
              {onSignOut && (
                <button 
                  onClick={onSignOut}
                  title="Sign out of account"
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                >
                  <LogOut size={16} />
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400 font-bold uppercase tracking-wider bg-slate-100/60 px-3 py-1.5 rounded-xl border border-slate-200">
                <Compass size={13} className="text-orange-500 animate-pulse" />
                Guest Mode
              </div>
              {onTriggerLogin && (
                <button 
                  onClick={onTriggerLogin}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition hover:shadow-md cursor-pointer"
                >
                  <LogIn size={14} />
                  Sign In
                </button>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Hero Welcome banner */}
      <header className="py-14 bg-gradient-to-b from-orange-50/50 to-orange-50 text-center px-4 relative overflow-hidden">
        <div className="max-w-2xl mx-auto relative z-10">
          <div className="inline-flex items-center gap-1.5 bg-orange-100 text-orange-700 text-[10px] font-bold px-3 py-1 rounded-full border border-orange-200 mb-4 select-none">
            <Sparkles size={11} />
            ELEVATED AI & SUPABASE AUTH
          </div>
          <h2 className="text-4xl md:text-5xl font-black text-slate-900 mb-2 tracking-tight leading-none">
            {session ? (
              <>Hey, <span className="text-orange-500">{userEmail.split('@')[0]}</span>!</>
            ) : (
              "Hungry? Let's fix that."
            )}
          </h2>
          <p className="text-slate-500 text-sm mb-8 font-medium">
            Browse through hundreds of fresh cuisines, verified automatically by visual delivery verification.
          </p>
          <SearchBar />
        </div>
        {/* Subtle decorative circles */}
        <div className="absolute top-[-50px] left-[-50px] w-48 h-48 bg-orange-100 rounded-full blur-[80px] opacity-40" />
        <div className="absolute bottom-[-50px] right-[-50px] w-64 h-64 bg-orange-200 rounded-full blur-[90px] opacity-30" />
      </header>

      {/* Main Content layout */}
      <main className="max-w-7xl mx-auto px-6 py-10">
        <section className="mb-14">
          <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-6">Browse by category</h3>
          <div className="flex gap-4 overflow-x-auto pb-4 justify-start no-scrollbar">
            {categories.map(c => (
              <button 
                key={c.id} 
                className="flex flex-col items-center gap-2 min-w-[100px] bg-white p-5 rounded-2xl border border-slate-200/60 hover:border-orange-300 hover:shadow-sm transition cursor-pointer select-none"
              >
                <span className="text-3xl filter drop-shadow-sm">{c.icon}</span>
                <span className="font-bold text-xs text-slate-600">{c.name}</span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <div className="flex justify-between items-center mb-8 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-xl font-bold text-slate-900 tracking-tight">Popular near you</h3>
              <p className="text-xs text-slate-400 font-medium">Carefully selected gourmet treats matching your preference</p>
            </div>
            <span className="text-xs font-bold text-orange-500 hover:underline cursor-pointer">View custom recommendations</span>
          </div>
          <FoodGrid items={foodItems} />
        </section>
      </main>
      
      {/* Persistent AI chat support panel */}
      <SupportChat />
    </div>
  );
};
