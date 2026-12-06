import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from '../lib/router';

export function AdminLoginPage() {
  const {
    user,
    isAdmin,
    authReady,
    signInAdminWithEmail,
    signInAdminWithGoogle,
    sendPasswordReset,
  } = useAuth();
  const { navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (authReady && user && isAdmin) {
      navigate('/admin');
    }
  }, [authReady, user, isAdmin, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await signInAdminWithEmail(email, password);
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: res.message || 'Access denied.',
        });
      } else {
        navigate('/admin');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAdmin = async () => {
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await signInAdminWithGoogle();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: res.message || 'Access denied.',
        });
      } else {
        navigate('/admin');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    setFeedback(null);
    const res = await sendPasswordReset(email);
    setFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message || 'Enter your admin email first.',
    });
  };

  return (
    <section className="py-12 lg:py-16 bg-light-surface dark:bg-dark-surface min-h-[70vh]">
      <div className="max-w-[500px] mx-auto px-gutter-md lg:px-gutter-lg">
        <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-6 lg:p-8 flex flex-col gap-6">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-DEFAULT bg-brand-dark-green text-gold-on-dark flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                admin_panel_settings
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-md text-light-on-surface-card dark:text-dark-on-surface-card">
                Administrator Sign In
              </h1>
              <p className="text-body-sm text-light-outline dark:text-dark-outline">
                Restricted portal for Ayesha Quran Academy administrators. Sign in only — public
                sign up is disabled here.
              </p>
            </div>
          </div>

          {feedback && (
            <div
              role="alert"
              className={`px-4 py-3 rounded-DEFAULT border text-body-sm ${
                feedback.type === 'success'
                  ? 'bg-light-surface-muted dark:bg-dark-surface-muted border-light-primary/30 text-light-on-surface dark:text-dark-on-surface'
                  : 'bg-light-error/10 dark:bg-dark-error/15 border-light-error/30 dark:border-dark-error/30 text-light-error dark:text-dark-error'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5" htmlFor="admin-email">
              <span className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card">
                Admin email *
              </span>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter email"
                className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="admin-password"
                  className="font-label text-label-sm text-light-on-surface-card dark:text-dark-on-surface-card"
                >
                  Password *
                </label>
                <button
                  type="button"
                  onClick={() => void handleReset()}
                  className="btn-interactive font-label text-label-sm text-light-primary dark:text-gold-on-dark hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="min-h-[44px] px-4 py-2.5 rounded-DEFAULT bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-interactive mt-1 inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-DEFAULT bg-brand-dark-green text-gold-on-dark border border-gold-on-dark/40 font-label text-label-lg hover:bg-brand-green disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
            >
              {submitting ? 'Verifying admin access...' : 'Sign In to Admin Panel'}
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
            <span className="text-body-sm text-light-outline dark:text-dark-outline">or</span>
            <div className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleAdmin}
            className="btn-interactive inline-flex items-center justify-center gap-2.5 min-h-[48px] px-5 py-2.5 rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted disabled:opacity-60 transition-colors duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              account_circle
            </span>
            <span>Admin Sign In with Google</span>
          </button>

          <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2 text-body-sm text-light-outline dark:text-dark-outline">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="btn-interactive font-label text-label-sm text-light-primary dark:text-gold-on-dark hover:underline cursor-pointer"
            >
              Return to Home
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="btn-interactive font-label text-label-sm text-light-primary dark:text-gold-on-dark hover:underline cursor-pointer"
            >
              Student Sign In
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
