import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from '../lib/router';

type AuthMode = 'signin' | 'signup' | 'reset';

export function LoginPage() {
  const {
    user,
    authReady,
    disabledNotice,
    clearDisabledNotice,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    sendPasswordReset,
  } = useAuth();
  const { navigate } = useRouter();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (authReady && user) {
      navigate('/quran');
    }
  }, [authReady, user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    clearDisabledNotice();
    setSubmitting(true);

    try {
      if (mode === 'reset') {
        const res = await sendPasswordReset(email);
        setFeedback({
          type: res.ok ? 'success' : 'error',
          text: res.message || (res.ok ? 'Password reset email sent.' : 'Could not send reset email.'),
        });
      } else if (mode === 'signup') {
        const res = await signUpWithEmail(name, email, password);
        if (!res.ok) {
          setFeedback({ type: 'error', text: res.message || 'Sign up failed.' });
        } else {
          navigate('/quran');
        }
      } else {
        const res = await signInWithEmail(email, password);
        if (!res.ok) {
          setFeedback({ type: 'error', text: res.message || 'Sign in failed.' });
        } else {
          navigate('/quran');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setFeedback(null);
    clearDisabledNotice();
    setSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.message || 'Google sign-in failed.' });
      } else {
        navigate('/quran');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-12 lg:py-16 bg-light-surface dark:bg-dark-surface min-h-[70vh]">
      <div className="max-w-[520px] mx-auto px-gutter-md lg:px-gutter-lg">
        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 lg:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card">
              {mode === 'signin'
                ? 'Student Sign In'
                : mode === 'signup'
                ? 'Create Student Account'
                : 'Reset Password'}
            </h1>
            <p className="text-body-md text-light-outline dark:text-dark-outline">
              {mode === 'reset'
                ? 'Enter your email address and we will send a password reset link.'
                : 'Save Quran ayah bookmarks, library book pages, and continue reading across devices.'}
            </p>
          </div>

          {mode !== 'reset' && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-light-surface dark:bg-dark-surface rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setFeedback(null);
                }}
                className={`btn-interactive min-h-[40px] rounded-sm font-label text-label-sm transition-colors duration-state-change cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setFeedback(null);
                }}
                className={`btn-interactive min-h-[40px] rounded-sm font-label text-label-sm transition-colors duration-state-change cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                }`}
              >
                Sign Up
              </button>
            </div>
          )}

          {(disabledNotice || feedback) && (
            <div
              role="alert"
              className={`px-4 py-3 rounded-DEFAULT border text-body-sm ${
                feedback?.type === 'success'
                  ? 'bg-light-surface-muted dark:bg-dark-surface-muted border-light-primary/30 text-light-on-surface dark:text-dark-on-surface'
                  : 'bg-light-error/10 dark:bg-dark-error/15 border-light-error/30 dark:border-dark-error/30 text-light-error dark:text-dark-error'
              }`}
            >
              {disabledNotice || feedback?.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'signup' && (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                  Full name *
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </label>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                Email address *
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </label>

            {mode !== 'reset' && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="login-password"
                    className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card"
                  >
                    Password *
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setFeedback(null);
                      }}
                      className="btn-interactive font-label text-label-sm text-light-primary dark:text-gold-on-dark hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-interactive mt-1 inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-DEFAULT bg-light-primary border border-gold-on-dark/35 text-light-on-primary font-label text-label-lg hover:bg-brand-dark-green disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                ? 'Create Account'
                : 'Send Reset Link'}
            </button>
          </form>

          {mode === 'reset' ? (
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setFeedback(null);
              }}
              className="font-label text-label-sm text-light-primary dark:text-gold-on-dark hover:underline self-start cursor-pointer"
            >
              Back to Sign In
            </button>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
                <span className="text-body-sm text-light-outline dark:text-dark-outline">or</span>
                <div className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogle}
                className="btn-interactive inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 py-2.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  account_circle
                </span>
                <span>Continue with Google</span>
              </button>
            </>
          )}

          <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3 text-body-sm text-light-outline dark:text-dark-outline">
            <span>Academy teacher or staff?</span>
            <button
              type="button"
              onClick={() => navigate('/admin-login')}
              className="btn-interactive font-label text-label-sm text-light-primary dark:text-gold-on-dark hover:underline cursor-pointer"
            >
              Admin Sign In
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
