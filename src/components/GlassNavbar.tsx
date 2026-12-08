import { ArrowUpRight, LogIn, LogOut, Menu, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';

export type NavRoute =
  | 'welcome'
  | 'dashboard'
  | 'create'
  | 'projects'
  | 'templates'
  | 'settings'
  | 'help';

interface GlassNavbarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
}

const NAV_LINKS: Array<{ id: NavRoute; label: string }> = [
  { id: 'dashboard', label: 'Workspace' },
  { id: 'create', label: 'Create' },
  { id: 'projects', label: 'Projects' },
  { id: 'templates', label: 'Templates' },
  { id: 'settings', label: 'Settings' },
  { id: 'help', label: 'Help' },
];

export function GlassNavbar({ activeRoute, onNavigate }: GlassNavbarProps) {
  const { user, profile, signingIn, signInWithGoogle, signOutUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <header className="glass-nav sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-10 h-[68px] flex items-center justify-between gap-8">
          {/* Zone 1: Animated WildClip Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('welcome')}
            className="group flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9F500] rounded-lg"
          >
            <motion.svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
              whileHover={{ scale: 1.07, rotate: -3 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              className="shrink-0"
            >
              <rect
                width="32"
                height="32"
                rx="9"
                fill="rgba(255,107,26,0.14)"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="1.2"
              />
              {/* Fox Ears Silhouette + 9:16 Vertical Frame */}
              <path
                d="M9 11L11.5 6.5L14.5 10.5H17.5L20.5 6.5L23 11V22.5C23 24.2 21.6 25.5 20 25.5H12C10.4 25.5 9 24.2 9 22.5V11Z"
                stroke="#FF6B1A"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path d="M14 14.5L19 17.5L14 20.5V14.5Z" fill="#FFFFFF" />
              <circle cx="25" cy="7" r="2.3" fill="#B9F500" />
            </motion.svg>
            <span className="font-clash text-xl font-bold tracking-tight text-white">
              Wild<span className="text-[#FF8533]">Clip</span>
            </span>
          </button>

          {/* Zone 2: Minimalist Studio Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-xs font-medium tracking-wide"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive ? 'text-white' : 'text-[#B4C2B6] hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-underline"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#FF6B1A] to-[#B9F500]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Account + Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg liquid-glass-subtle hover:border-white/25 text-xs text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {profile?.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-md object-cover"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-md bg-[#FF6B1A]/40 flex items-center justify-center text-[10px] font-semibold">
                      {(profile?.displayName || 'C').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="max-w-[110px] truncate">
                    {profile?.displayName || 'Account'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-2 text-[#B4C2B6] hover:text-white rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg liquid-glass-subtle hover:border-white/25 text-xs font-medium text-[#B4C2B6] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{signingIn ? 'Connecting...' : 'Sign in'}</span>
              </button>
            )}

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onNavigate('create')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-[0_10px_28px_-10px_rgba(255,107,26,0.85)]"
            >
              <span>Start creating</span>
              <ArrowUpRight className="w-4 h-4 text-[#B9F500]" />
            </motion.button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 text-[#B4C2B6] hover:text-white rounded-lg hover:bg-white/[0.06] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Glass Dropdown Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-white/[0.08] px-5 py-4 space-y-1.5 bg-[#0B120D]/95 backdrop-blur-2xl">
            {NAV_LINKS.map((item) => {
              const isActive = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#FF6B1A]/20 text-[#B9F500]'
                      : 'text-[#B4C2B6] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="pt-2 border-t border-white/[0.08]">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                    setMobileOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs text-[#B4C2B6] hover:text-white cursor-pointer"
                >
                  Sign out ({profile?.displayName})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void signInWithGoogle();
                    setMobileOpen(false);
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-medium text-[#B9F500] cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
