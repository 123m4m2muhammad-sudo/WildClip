import { Check, LogIn, LogOut, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { CAPTION_TEMPLATES } from '../lib/templates.ts';
import type { CaptionPresetId, FramingMode } from '../types/aiclip.ts';

export function SettingsView() {
  const {
    user,
    profile,
    signingIn,
    authError,
    signInWithGoogle,
    signOutUser,
    updatePreferences,
  } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [defaultPreset, setDefaultPreset] = useState<CaptionPresetId>(
    profile?.defaultCaptionPreset || 'bold-pop'
  );
  const [defaultFraming, setDefaultFraming] = useState<FramingMode>(
    profile?.defaultFramingMode || 'crop'
  );
  const [defaultDuration, setDefaultDuration] = useState<number>(
    profile?.defaultTargetDuration || 30
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setDefaultPreset(profile.defaultCaptionPreset);
      setDefaultFraming(profile.defaultFramingMode);
      setDefaultDuration(profile.defaultTargetDuration);
    }
  }, [profile]);

  async function handleSave() {
    setSaving(true);
    setSavedNotice(false);
    try {
      await updatePreferences({
        displayName: displayName.trim() || 'Creator',
        defaultCaptionPreset: defaultPreset,
        defaultFramingMode: defaultFraming,
        defaultTargetDuration: defaultDuration,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-10 pb-12">
      <div className="space-y-2.5 pt-2">
        <p className="font-mono-tabular text-xs text-[#B9F500] tracking-wider">
          PREFERENCES & CLOUD
        </p>
        <h1 className="font-clash text-4xl sm:text-5xl font-bold tracking-[-0.035em] leading-[0.98] text-white">
          Studio settings.
        </h1>
        <p className="text-sm sm:text-base text-[#B4C2B6]">
          Manage your connected Google account and default 9:16 vertical export preferences.
        </p>
      </div>

      {/* Account Section */}
      <div className="liquid-glass rounded-2xl p-6 sm:p-7 space-y-5">
        <h2 className="font-display text-base font-semibold text-white">
          Account & Cloud Sync
        </h2>

        {user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover border border-white/[0.14]"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-[#FF6B1A]/25 border border-[#FF8533]/40 flex items-center justify-center text-sm font-semibold text-white">
                  {(profile?.displayName || 'C').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <p className="font-display text-sm font-semibold text-white">
                  {profile?.displayName || 'Creator'}
                </p>
                <p className="text-xs text-[#B4C2B6]">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#B4C2B6] hover:text-white liquid-glass-subtle hover:border-white/25 rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-[#B4C2B6] max-w-md leading-relaxed">
              Sign in with Google to sync your projects, transcripts, and rendering presets across sessions.
            </p>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] disabled:opacity-60 rounded-xl transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              <LogIn className="w-4 h-4" />
              <span>{signingIn ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          </div>
        )}

        {authError && <p className="text-xs text-rose-400">{authError}</p>}
      </div>

      {/* Default Export & Caption Preferences */}
      <div className="liquid-glass rounded-2xl p-6 sm:p-7 space-y-6">
        <h2 className="font-display text-base font-semibold text-white">
          Default Export Preferences
        </h2>

        {user && (
          <div className="space-y-1.5">
            <label
              htmlFor="settings-display-name"
              className="block text-xs font-medium text-[#B4C2B6]"
            >
              Profile Display Name
            </label>
            <input
              id="settings-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full max-w-sm px-3.5 py-2.5 text-sm text-white bg-[#0B120D]/90 border border-white/[0.12] focus:border-[#FF8533] rounded-xl focus:outline-none"
            />
          </div>
        )}

        <div className="space-y-2.5">
          <span className="block text-xs font-medium text-[#B4C2B6]">
            Default Caption Style
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CAPTION_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setDefaultPreset(tpl.id)}
                className={`p-3.5 text-left rounded-xl border transition-colors cursor-pointer ${
                  defaultPreset === tpl.id
                    ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                }`}
              >
                <p className="font-display text-xs font-semibold">{tpl.name}</p>
                <p className="text-[11px] text-[#B4C2B6] mt-0.5 line-clamp-1">
                  {tpl.subtitle}
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-[#B4C2B6]">
              Default 9:16 Framing
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDefaultFraming('crop')}
                className={`px-3 py-2.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                  defaultFraming === 'crop'
                    ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                }`}
              >
                Center Fill Crop
              </button>
              <button
                type="button"
                onClick={() => setDefaultFraming('fit')}
                className={`px-3 py-2.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                  defaultFraming === 'fit'
                    ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                }`}
              >
                Blurred Fill Fit
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-[#B4C2B6]">
              Default Clip Length
            </span>
            <div className="grid grid-cols-4 gap-2">
              {[15, 30, 45, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setDefaultDuration(sec)}
                  className={`py-2.5 text-xs font-mono-tabular font-medium rounded-xl border transition-colors cursor-pointer ${
                    defaultDuration === sec
                      ? 'bg-[#22C55E]/20 border-[#B9F500] text-[#B9F500]'
                      : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2 flex items-center gap-4">
          <button
            type="button"
            disabled={saving || !user}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B9F500]">
              <Check className="w-3.5 h-3.5" />
              Saved to cloud
            </span>
          )}
          {!user && (
            <span className="text-xs text-[#B4C2B6]">
              Sign in above to save cloud preferences.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
