import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  microsoftProvider,
} from '../lib/firebase';

export type AuthProviderKind = 'google' | 'microsoft' | 'email';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  channelName: string;
  provider: AuthProviderKind;
  photoURL?: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfileRecord | null;
  authReady: boolean;
  registerWithEmail: (input: {
    displayName: string;
    channelName: string;
    email: string;
    password: string;
  }) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithMicrosoft: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  updateCreatorProfile: (displayName: string, channelName: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function detectProviderKind(user: User, fallback: AuthProviderKind): AuthProviderKind {
  const pid = user.providerData[0]?.providerId ?? '';
  if (pid.includes('google')) return 'google';
  if (pid.includes('microsoft')) return 'microsoft';
  if (pid === 'password') return 'email';
  return fallback;
}

async function ensureUserProfile(
  user: User,
  providerHint: AuthProviderKind,
  displayNameOverride?: string,
  channelNameOverride?: string
): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data() as Partial<UserProfileRecord>;
    return {
      uid: user.uid,
      displayName: data.displayName || user.displayName || 'Creator',
      email: data.email || user.email || '',
      channelName: data.channelName || `${user.displayName || 'Jamiestra'} Live`,
      provider: (data.provider as AuthProviderKind) || detectProviderKind(user, providerHint),
      photoURL: data.photoURL || user.photoURL || undefined,
    };
  }

  const cleanDisplayName = sanitizeString(
    displayNameOverride || user.displayName || user.email?.split('@')[0] || 'Creator',
    100
  );
  const cleanChannelName = sanitizeString(
    channelNameOverride || `${cleanDisplayName} Live`,
    80
  );
  const cleanEmail = sanitizeString(user.email || '', 254);
  const cleanProvider = detectProviderKind(user, providerHint);
  const payload: Record<string, unknown> = {
    uid: user.uid,
    displayName: cleanDisplayName || 'Creator',
    email: cleanEmail,
    channelName: cleanChannelName || 'Jamiestra Channel',
    provider: cleanProvider,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (user.photoURL && user.photoURL.length <= 500) {
    payload['photoURL'] = user.photoURL;
  }

  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    uid: user.uid,
    displayName: payload['displayName'] as string,
    email: cleanEmail,
    channelName: payload['channelName'] as string,
    provider: cleanProvider,
    photoURL: payload['photoURL'] as string | undefined,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const rec = await ensureUserProfile(nextUser, 'email');
        setProfile(rec);
      } catch {
        setProfile({
          uid: nextUser.uid,
          displayName: nextUser.displayName || nextUser.email?.split('@')[0] || 'Creator',
          email: nextUser.email || '',
          channelName: `${nextUser.displayName || 'Jamiestra'} Live`,
          provider: detectProviderKind(nextUser, 'email'),
          photoURL: nextUser.photoURL || undefined,
        });
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const registerWithEmail = async ({
    displayName,
    channelName,
    email,
    password,
  }: {
    displayName: string;
    channelName: string;
    email: string;
    password: string;
  }) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = sanitizeString(displayName, 100) || 'Creator';
    await updateProfile(cred.user, { displayName: cleanName });
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email dispatch is best-effort if quota/template is unconfigured
    }
    const rec = await ensureUserProfile(cred.user, 'email', cleanName, channelName);
    setProfile(rec);
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const rec = await ensureUserProfile(cred.user, 'email');
    setProfile(rec);
  };

  const signInWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const rec = await ensureUserProfile(cred.user, 'google');
    setProfile(rec);
  };

  const signInWithMicrosoft = async () => {
    const cred = await signInWithPopup(auth, microsoftProvider);
    const rec = await ensureUserProfile(cred.user, 'microsoft');
    setProfile(rec);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const updateCreatorProfile = async (displayName: string, channelName: string) => {
    const current = auth.currentUser;
    if (!current || !profile) return;
    const cleanDisplay = sanitizeString(displayName, 100);
    const cleanChannel = sanitizeString(channelName, 80);
    if (!cleanDisplay || !cleanChannel) {
      throw new Error('Display name and channel name cannot be empty.');
    }
    const ref = doc(db, 'users', current.uid);
    const path = `users/${current.uid}`;
    try {
      await updateDoc(ref, {
        displayName: cleanDisplay,
        channelName: cleanChannel,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    await updateProfile(current, { displayName: cleanDisplay }).catch(() => {});
    setProfile({ ...profile, displayName: cleanDisplay, channelName: cleanChannel });
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        registerWithEmail,
        signInWithEmail,
        signInWithGoogle,
        signInWithMicrosoft,
        resetPassword,
        resendVerification,
        updateCreatorProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
