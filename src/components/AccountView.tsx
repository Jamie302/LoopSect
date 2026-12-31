import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, LogOut, Mail, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { HOST_AVATAR_URL } from '../data/seedData';
import { ParentalControls, SavedPaymentCard } from '../types';
import { ParentalControlsPanel } from './ParentalControlsPanel';
import { PaymentMethodsPanel } from './PaymentMethodsPanel';

interface AccountViewProps {
  parentalControls: ParentalControls;
  paymentCards: SavedPaymentCard[];
  liveElapsedSec: number;
  initialSubTab?: 'account' | 'settings';
  onUpdateParentalControls: (patch: Partial<ParentalControls>) => void;
  onAddPaymentCard: (card: Omit<SavedPaymentCard, 'id' | 'addedAt' | 'isDefault'>) => void;
  onRemovePaymentCard: (id: string) => void;
  onSetDefaultPaymentCard: (id: string) => void;
  onNotify: (msg: string) => void;
  onContinueToStudio: () => void;
}

function formatAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Incorrect email or password. Try again or reset your password.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'No account found with that email address.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Choose a stronger password with at least 6 characters.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing.';
  }
  if (msg.includes('auth/popup-blocked')) {
    return 'Allow browser popups for this site to continue with Google or Microsoft.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'This sign-in provider is not enabled yet in Firebase Console > Authentication > Sign-in method.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'Enter a valid email address.';
  }
  return msg.replace(/^Firebase:\s*/i, '').slice(0, 180) || 'Could not complete authentication.';
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
      />
      <path
        fill="#34A853"
        d="M3.3 7.6l3.2 2.3C7.4 7.8 9.5 6.2 12 6.2c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.1 14.6 2.2 12 2.2 8.2 2.2 4.9 4.4 3.3 7.6z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.8-5.6-4.2l-3.2 2.5C4.8 19.5 8.1 21.8 12 21.8z"
      />
      <path
        fill="#4285F4"
        d="M21.6 14.5c0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.4-1.1 2.4-2.1 3l3 2.5c1.9-1.7 3.3-4.3 3.3-8.1z"
      />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="2" width="9.5" height="9.5" fill="#F25022" />
      <rect x="12.5" y="2" width="9.5" height="9.5" fill="#7FBA00" />
      <rect x="2" y="12.5" width="9.5" height="9.5" fill="#00A4EF" />
      <rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#FFB900" />
    </svg>
  );
}

export function AccountView({
  parentalControls,
  paymentCards,
  liveElapsedSec,
  initialSubTab = 'account',
  onUpdateParentalControls,
  onAddPaymentCard,
  onRemovePaymentCard,
  onSetDefaultPaymentCard,
  onNotify,
  onContinueToStudio,
}: AccountViewProps) {
  const {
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
  } = useAuth();

  const [subTab, setSubTab] = useState<'account' | 'settings'>(initialSubTab);
  const [mode, setMode] = useState<'register' | 'signin'>('register');
  const [displayName, setDisplayName] = useState('');
  const [channelName, setChannelName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Profile editor state when signed in
  const [editDisplay, setEditDisplay] = useState(profile?.displayName ?? '');
  const [editChannel, setEditChannel] = useState(profile?.channelName ?? '');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (profile) {
      setEditDisplay(profile.displayName);
      setEditChannel(profile.channelName);
    }
  }, [profile]);

  const tabSwitcher = (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#232934] pb-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#F1F4F8]">
          {subTab === 'settings' ? 'Settings' : 'Creator Account'}
        </h1>
        <p className="text-xs text-[#98A2B3] mt-0.5">
          {subTab === 'settings'
            ? 'Manage saved payment card details, safety ratings, PIN locks, and daily limits.'
            : 'Sign in or register with Google, Microsoft, or any email address.'}
        </p>
      </div>
      <div className="flex items-center p-1 rounded-md bg-[#111419] border border-[#232934] shrink-0">
        <button
          type="button"
          onClick={() => setSubTab('account')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
            subTab === 'account'
              ? 'bg-[#232934] text-[#F1F4F8]'
              : 'text-[#98A2B3] hover:text-[#F1F4F8]'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          Account
        </button>
        <button
          type="button"
          onClick={() => setSubTab('settings')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
            subTab === 'settings'
              ? 'bg-[#232934] text-[#F1F4F8]'
              : 'text-[#98A2B3] hover:text-[#F1F4F8]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Settings &amp; Parental Controls
        </button>
      </div>
    </div>
  );

  if (subTab === 'settings') {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          {tabSwitcher}
          <div className="rounded-lg border border-[#232934] bg-[#111419] p-6 sm:p-8">
            <PaymentMethodsPanel
              cards={paymentCards}
              onAddCard={onAddPaymentCard}
              onRemoveCard={onRemovePaymentCard}
              onSetDefaultCard={onSetDefaultPaymentCard}
              onNotify={onNotify}
            />
          </div>
          <div className="rounded-lg border border-[#232934] bg-[#111419] p-6 sm:p-8">
            <ParentalControlsPanel
              controls={parentalControls}
              liveElapsedSec={liveElapsedSec}
              onUpdateControls={onUpdateParentalControls}
              onNotify={onNotify}
            />
          </div>
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-4xl">
          {tabSwitcher}
          <div className="mx-auto max-w-md rounded-lg border border-[#232934] bg-[#111419] p-8 text-center text-xs text-[#98A2B3]">
            Checking your creator session...
          </div>
        </div>
      </div>
    );
  }

  // Signed-in creator account view
  if (user && profile) {
    const providerLabel =
      profile.provider === 'google'
        ? 'Google'
        : profile.provider === 'microsoft'
          ? 'Microsoft'
          : 'Email';

    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-4xl">
          {tabSwitcher}
          <div className="mx-auto max-w-xl rounded-lg border border-[#232934] bg-[#111419] p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-[#232934] pb-5">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={profile.photoURL || HOST_AVATAR_URL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full object-cover border border-[#2C3442] shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-xl font-semibold text-[#F1F4F8] truncate">
                  {profile.displayName}
                </h1>
                <p className="text-xs text-[#98A2B3] truncate">{profile.email}</p>
                <p className="text-xs text-[#98A2B3] mt-0.5">
                  Signed in via {providerLabel} ·{' '}
                  <span className={user.emailVerified ? 'text-[#86EFAC]' : 'text-[#FCD34D]'}>
                    {user.emailVerified ? 'Verified email' : 'Verification pending'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await logout();
                onNotify('Signed out of Jamiestra Studio.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>

          {!user.emailVerified && profile.provider === 'email' && (
            <div className="rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#FDE68A]">
                Check your inbox to verify {profile.email}.
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await resendVerification();
                    onNotify('Verification email sent.');
                  } catch (err) {
                    setError(formatAuthError(err));
                  }
                }}
                className="px-3 py-1.5 text-xs font-medium rounded border border-[#F59E0B]/50 text-[#FEF3C7] hover:bg-[#F59E0B]/20 whitespace-nowrap"
              >
                Resend Email
              </button>
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              setSubmitting('profile');
              try {
                await updateCreatorProfile(editDisplay, editChannel);
                onNotify('Creator profile saved.');
              } catch (err) {
                setError(formatAuthError(err));
              } finally {
                setSubmitting(null);
              }
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#98A2B3]" htmlFor="profile-display">
                Creator Display Name
              </label>
              <input
                id="profile-display"
                type="text"
                maxLength={100}
                value={editDisplay}
                onChange={(e) => setEditDisplay(e.target.value)}
                className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-sm text-[#F1F4F8]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#98A2B3]" htmlFor="profile-channel">
                Broadcast Channel Name
              </label>
              <input
                id="profile-channel"
                type="text"
                maxLength={80}
                value={editChannel}
                onChange={(e) => setEditChannel(e.target.value)}
                className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-sm text-[#F1F4F8]"
              />
            </div>

            {error && <p className="text-xs text-[#FCA5A5]">{error}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onContinueToStudio}
                className="px-4 py-2 text-xs font-medium rounded-md border border-[#2C3442] bg-[#171B22] text-[#F1F4F8] hover:bg-[#232934]"
              >
                Back to Studio
              </button>
              <button
                type="submit"
                disabled={submitting === 'profile'}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#E53935] text-white hover:bg-[#C62828] disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {submitting === 'profile' ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
          </div>
        </div>
      </div>
    );
  }

  // Registration & Sign-In Page
  const handleProviderAuth = async (kind: 'google' | 'microsoft') => {
    setError(null);
    setInfoMsg(null);
    setSubmitting(kind);
    try {
      if (kind === 'google') {
        await signInWithGoogle();
        onNotify('Signed in with Google.');
      } else {
        await signInWithMicrosoft();
        onNotify('Signed in with Microsoft.');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (!email.trim().includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      if (!displayName.trim()) {
        setError('Enter your name to create your account.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting('email');
    try {
      if (mode === 'register') {
        await registerWithEmail({
          displayName,
          channelName: channelName.trim() || `${displayName.trim()} Live`,
          email,
          password,
        });
        onNotify('Account created. Check your email to verify your address.');
      } else {
        await signInWithEmail(email, password);
        onNotify('Welcome back to Jamiestra Studio.');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfoMsg(null);
    if (!email.trim().includes('@')) {
      setError('Enter your email address first to receive a password reset link.');
      return;
    }
    setSubmitting('reset');
    try {
      await resetPassword(email);
      setInfoMsg(`Password reset email sent to ${email.trim()}.`);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-4xl">
        {tabSwitcher}
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-lg border border-[#232934] bg-[#111419] overflow-hidden">
        {/* Left: Editorial Broadcast Visual */}
        <div className="hidden lg:flex lg:col-span-5 relative flex-col justify-between p-8 bg-[#07090C] border-r border-[#232934]">
          <img
            src="/src/assets/images/studio_lofi_desk_1798393890535.jpg"
            alt="Jamiestra 24/7 studio broadcast desk"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-50"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#07090C] via-[#07090C]/70 to-[#07090C]/40"
          />
          <div className="relative z-10 font-display text-lg font-bold tracking-tight text-white">
            Jamiestra Studio
          </div>
          <div className="relative z-10 space-y-2">
            <h2 className="text-2xl font-semibold text-white leading-tight">
              Run your 24/7 broadcast from one account.
            </h2>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Register with Google, Microsoft, or any email service — including Gmail, Outlook, Yahoo, iCloud, Proton, or custom domains.
            </p>
          </div>
        </div>

        {/* Right: Registration / Sign-In Form */}
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#F1F4F8]">
                {mode === 'register' ? 'Create Creator Account' : 'Sign In'}
              </h1>
              <p className="text-xs text-[#98A2B3] mt-0.5">
                {mode === 'register'
                  ? 'Free registration for your live studio profile.'
                  : 'Access your saved creator channel profile.'}
              </p>
            </div>

            <div className="flex items-center p-1 rounded-md bg-[#0E1116] border border-[#232934] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setInfoMsg(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  mode === 'register' ? 'bg-[#232934] text-[#F1F4F8]' : 'text-[#98A2B3]'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setInfoMsg(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                  mode === 'signin' ? 'bg-[#232934] text-[#F1F4F8]' : 'text-[#98A2B3]'
                }`}
              >
                Sign In
              </button>
            </div>
          </div>

          {/* Google & Microsoft Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleProviderAuth('google')}
              disabled={submitting !== null}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-md border border-[#2C3442] bg-[#171B22] px-4 py-2.5 text-xs font-semibold text-[#F1F4F8] hover:bg-[#232934] disabled:opacity-60 whitespace-nowrap"
            >
              <GoogleIcon />
              {submitting === 'google' ? 'Connecting...' : 'Continue with Google'}
            </button>

            <button
              type="button"
              onClick={() => handleProviderAuth('microsoft')}
              disabled={submitting !== null}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-md border border-[#2C3442] bg-[#171B22] px-4 py-2.5 text-xs font-semibold text-[#F1F4F8] hover:bg-[#232934] disabled:opacity-60 whitespace-nowrap"
            >
              <MicrosoftIcon />
              {submitting === 'microsoft' ? 'Connecting...' : 'Continue with Microsoft'}
            </button>
          </div>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-[#232934]" />
            <span className="px-3 text-[11px] text-[#667085] whitespace-nowrap">
              Or use any email service (Yahoo, iCloud, Proton, Outlook, custom)
            </span>
            <div className="flex-1 border-t border-[#232934]" />
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#98A2B3]" htmlFor="reg-name">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    maxLength={100}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs text-[#F1F4F8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#98A2B3]" htmlFor="reg-channel">
                    Channel Name
                  </label>
                  <input
                    id="reg-channel"
                    type="text"
                    maxLength={80}
                    value={channelName}
                    onChange={(e) => setChannelName(e.target.value)}
                    placeholder="Night Tape Radio"
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs text-[#F1F4F8]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#98A2B3]" htmlFor="reg-email">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yahoo.com, you@icloud.com, or work email"
                className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs text-[#F1F4F8]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#98A2B3]" htmlFor="reg-pass">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="reg-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] pl-3 pr-9 py-2 text-xs text-[#F1F4F8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#F1F4F8]"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#98A2B3]" htmlFor="reg-confirm">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full rounded-md border border-[#2C3442] bg-[#0B0D10] px-3 py-2 text-xs text-[#F1F4F8]"
                  />
                </div>
              )}
            </div>

            {error && (
              <p role="alert" className="rounded-md border border-[#E53935]/40 bg-[#E53935]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                {error}
              </p>
            )}

            {infoMsg && (
              <p className="rounded-md border border-[#16A34A]/40 bg-[#16A34A]/10 px-3 py-2 text-xs text-[#86EFAC]">
                {infoMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {mode === 'signin' ? (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={submitting !== null}
                  className="text-xs text-[#98A2B3] hover:text-[#F1F4F8]"
                >
                  Forgot password?
                </button>
              ) : (
                <span className="text-[11px] text-[#667085]">
                  Supports any valid email address
                </span>
              )}

              <button
                type="submit"
                disabled={submitting !== null}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#E53935] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#C62828] disabled:opacity-60 whitespace-nowrap"
              >
                <Mail className="h-3.5 w-3.5" />
                {submitting === 'email'
                  ? 'Please wait...'
                  : mode === 'register'
                    ? 'Register with Email'
                    : 'Sign In with Email'}
              </button>
            </div>
          </form>
        </div>
        </div>
      </div>
    </div>
  );
}
