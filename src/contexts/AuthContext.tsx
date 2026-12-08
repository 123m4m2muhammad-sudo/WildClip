import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  ensureUserProfile,
  updateUserPreferencesInCloud,
} from '../lib/cloudStore.ts';
import { auth, googleProvider } from '../lib/firebase.ts';
import type { UserProfileData } from '../types/aiclip.ts';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfileData | null;
  authError: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updatePreferences: (
    updates: Partial<
      Pick<
        UserProfileData,
        | 'displayName'
        | 'defaultCaptionPreset'
        | 'defaultFramingMode'
        | 'defaultTargetDuration'
      >
    >
  ) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const loaded = await ensureUserProfile(nextUser);
          setProfile(loaded);
          setAuthError(null);
        } catch (err) {
          console.error('Failed loading user profile:', err);
          setProfile({
            uid: nextUser.uid,
            displayName: nextUser.displayName || 'Creator',
            email: nextUser.email || undefined,
            photoURL: nextUser.photoURL || undefined,
            defaultCaptionPreset: 'bold-pop',
            defaultFramingMode: 'crop',
            defaultTargetDuration: 30,
          });
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to complete Google Sign-In.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const updatePreferences = useCallback(
    async (
      updates: Partial<
        Pick<
          UserProfileData,
          | 'displayName'
          | 'defaultCaptionPreset'
          | 'defaultFramingMode'
          | 'defaultTargetDuration'
        >
      >
    ) => {
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      if (user) {
        await updateUserPreferencesInCloud(user.uid, updates);
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        authError,
        signingIn,
        signInWithGoogle,
        signOutUser,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
