import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { User } from 'firebase/auth';
import { UserProfile } from '../types/models';

interface AuthActionResult {
  ok: boolean;
  message?: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  disabledNotice: string | null;
  clearDisabledNotice: () => void;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (
    name: string,
    email: string,
    password: string
  ) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signInAdminWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  signInAdminWithGoogle: () => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ADMIN_OWNER_EMAIL = 'seddingmy24@gmail.com';

function isVerifiedOwnerEmail(firebaseUser: User | null): boolean {
  return Boolean(
    firebaseUser?.email &&
      firebaseUser.email.toLowerCase() === ADMIN_OWNER_EMAIL &&
      firebaseUser.emailVerified
  );
}

let persistencePromise: Promise<void> | null = null;

async function loadFirebaseRuntime() {
  const [authMod, firestoreMod, fb] = await Promise.all([
    import('firebase/auth'),
    import('firebase/firestore'),
    import('../lib/firebase'),
  ]);

  if (!persistencePromise) {
    persistencePromise = authMod
      .setPersistence(fb.auth, authMod.browserLocalPersistence)
      .catch(() => {
        // Fallback to Firebase default persistence if browser blocks IndexedDB/localStorage
      });
  }
  await persistencePromise;

  return { authMod, firestoreMod, fb };
}

function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in Firebase Authentication yet. Enable Email/Password and Google sign-in in the Firebase Console.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    default:
      return error instanceof Error
        ? error.message
        : 'Authentication failed. Please try again.';
  }
}

async function ensureAndLoadUserProfile(
  firebaseUser: User,
  fallbackName?: string
): Promise<{ profile: UserProfile; claimIsAdmin: boolean }> {
  const { authMod, firestoreMod, fb } = await loadFirebaseRuntime();
  const userRef = firestoreMod.doc(fb.db, 'users', firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;

  let claimIsAdmin = false;
  try {
    const tokenResult = await authMod.getIdTokenResult(firebaseUser);
    claimIsAdmin = tokenResult.claims?.role === 'admin' || tokenResult.claims?.admin === true;
  } catch {
    claimIsAdmin = false;
  }

  let snap;
  try {
    snap = await firestoreMod.getDoc(userRef);
  } catch (err) {
    return fb.handleFirestoreError(err, fb.OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data() as UserProfile;
    return { profile: data, claimIsAdmin };
  }

  const safeName = (
    fallbackName ||
    firebaseUser.displayName ||
    firebaseUser.email?.split('@')[0] ||
    'Student'
  )
    .trim()
    .slice(0, 120);

  const safeEmail = (firebaseUser.email || 'unknown@user.local').trim().slice(0, 200);

  const newProfileData = {
    uid: firebaseUser.uid,
    name: safeName,
    email: safeEmail,
    role: 'user' as const,
    disabled: false,
    createdAt: firestoreMod.serverTimestamp(),
    updatedAt: firestoreMod.serverTimestamp(),
  };

  try {
    await firestoreMod.setDoc(userRef, newProfileData);
    const createdSnap = await firestoreMod.getDoc(userRef);
    if (createdSnap.exists()) {
      return { profile: createdSnap.data() as UserProfile, claimIsAdmin };
    }
  } catch (err) {
    return fb.handleFirestoreError(err, fb.OperationType.CREATE, path);
  }

  return {
    profile: {
      uid: firebaseUser.uid,
      name: safeName,
      email: safeEmail,
      role: 'user',
      disabled: false,
    },
    claimIsAdmin,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [claimIsAdmin, setClaimIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [disabledNotice, setDisabledNotice] = useState<string | null>(null);

  const loadUserState = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUser(null);
      setProfile(null);
      setClaimIsAdmin(false);
      setAuthReady(true);
      return;
    }

    try {
      const result = await ensureAndLoadUserProfile(firebaseUser);
      if (result.profile.disabled) {
        const { authMod, fb } = await loadFirebaseRuntime();
        await authMod.signOut(fb.auth);
        setUser(null);
        setProfile(null);
        setClaimIsAdmin(false);
        setDisabledNotice(
          'Your account has been disabled by an administrator. Please contact Ayesha Quran Academy office for assistance.'
        );
        setAuthReady(true);
        return;
      }
      setUser(firebaseUser);
      setProfile(result.profile);
      setClaimIsAdmin(result.claimIsAdmin);
    } catch (err) {
      console.error('Failed to load user profile:', err);
      setUser(firebaseUser);
      setProfile(null);
      setClaimIsAdmin(false);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    loadFirebaseRuntime()
      .then(({ authMod, fb }) => {
        if (!active) return;
        unsubscribe = authMod.onAuthStateChanged(fb.auth, (firebaseUser) => {
          void loadUserState(firebaseUser);
        });
      })
      .catch(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [loadUserState]);

  const refreshProfile = useCallback(async () => {
    const { fb } = await loadFirebaseRuntime();
    if (fb.auth.currentUser) {
      await loadUserState(fb.auth.currentUser);
    }
  }, [loadUserState]);

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<AuthActionResult> => {
    setDisabledNotice(null);
    try {
      const { authMod, fb } = await loadFirebaseRuntime();
      const cred = await authMod.signInWithEmailAndPassword(fb.auth, email.trim(), password);
      const { profile: loaded } = await ensureAndLoadUserProfile(cred.user);
      if (loaded.disabled) {
        await authMod.signOut(fb.auth);
        return {
          ok: false,
          message:
            'Your account has been disabled by an administrator. Please contact our office.',
        };
      }
      setProfile(loaded);
      return { ok: true };
    } catch (error) {
      return { ok: false, message: formatFirebaseAuthError(error) };
    }
  };

  const signUpWithEmail = async (
    name: string,
    email: string,
    password: string
  ): Promise<AuthActionResult> => {
    setDisabledNotice(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      return { ok: false, message: 'Please enter your full name.' };
    }
    try {
      const { authMod, fb } = await loadFirebaseRuntime();
      const cred = await authMod.createUserWithEmailAndPassword(fb.auth, email.trim(), password);
      await authMod.updateProfile(cred.user, { displayName: trimmedName.slice(0, 120) });
      const { profile: loaded } = await ensureAndLoadUserProfile(cred.user, trimmedName);
      setProfile(loaded);
      try {
        await authMod.sendEmailVerification(cred.user);
      } catch {
        // Non-blocking verification email send
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, message: formatFirebaseAuthError(error) };
    }
  };

  const signInWithGoogle = async (): Promise<AuthActionResult> => {
    setDisabledNotice(null);
    try {
      const { authMod, fb } = await loadFirebaseRuntime();
      const cred = await authMod.signInWithPopup(fb.auth, fb.googleProvider);
      const { profile: loaded, claimIsAdmin: claim } = await ensureAndLoadUserProfile(
        cred.user
      );
      if (loaded.disabled) {
        await authMod.signOut(fb.auth);
        return {
          ok: false,
          message:
            'Your account has been disabled by an administrator. Please contact our office.',
        };
      }
      setProfile(loaded);
      setClaimIsAdmin(claim);
      return { ok: true };
    } catch (error) {
      return { ok: false, message: formatFirebaseAuthError(error) };
    }
  };

  const verifyAdminEligibility = async (firebaseUser: User): Promise<AuthActionResult> => {
    const { authMod, fb } = await loadFirebaseRuntime();
    const { profile: loaded, claimIsAdmin: claim } = await ensureAndLoadUserProfile(
      firebaseUser
    );
    if (loaded.disabled) {
      await authMod.signOut(fb.auth);
      return { ok: false, message: 'This administrator account is disabled.' };
    }
    const ownerVerified = isVerifiedOwnerEmail(firebaseUser);
    const hasAdminPrivilege = loaded.role === 'admin' || claim || ownerVerified;
    if (!hasAdminPrivilege) {
      const isUnverifiedOwner =
        firebaseUser.email?.toLowerCase() === ADMIN_OWNER_EMAIL && !firebaseUser.emailVerified;
      if (isUnverifiedOwner) {
        try {
          await authMod.sendEmailVerification(firebaseUser);
        } catch {
          // Ignore rate-limit or transient verification email errors
        }
      }
      await authMod.signOut(fb.auth);
      setUser(null);
      setProfile(null);
      setClaimIsAdmin(false);
      return {
        ok: false,
        message: isUnverifiedOwner
          ? 'A verification link has been sent to your administrator email address. Verify your email first, or use "Admin Sign In with Google".'
          : 'Access denied. Only accounts assigned role "admin" in Firestore (or admin custom claim) can sign in here.',
      };
    }
    setUser(firebaseUser);
    setProfile(loaded);
    setClaimIsAdmin(claim);
    return { ok: true };
  };

  const signInAdminWithEmail = async (
    email: string,
    password: string
  ): Promise<AuthActionResult> => {
    setDisabledNotice(null);
    try {
      const { authMod, fb } = await loadFirebaseRuntime();
      const cred = await authMod.signInWithEmailAndPassword(fb.auth, email.trim(), password);
      return await verifyAdminEligibility(cred.user);
    } catch (error) {
      return { ok: false, message: formatFirebaseAuthError(error) };
    }
  };

  const signInAdminWithGoogle = async (): Promise<AuthActionResult> => {
    setDisabledNotice(null);
    try {
      const { authMod, fb } = await loadFirebaseRuntime();
      const cred = await authMod.signInWithPopup(fb.auth, fb.googleProvider);
      return await verifyAdminEligibility(cred.user);
    } catch (error) {
      return { ok: false, message: formatFirebaseAuthError(error) };
    }
  };

  const sendPasswordReset = async (email: string): Promise<AuthActionResult> => {
    const trimmed = email.trim();
    if (!trimmed) {
      return { ok: false, message: 'Please enter your email address first.' };
    }
    try {
      const { authMod, fb } = await loadFirebaseRuntime();
      await authMod.sendPasswordResetEmail(fb.auth, trimmed);
      return {
        ok: true,
        message: 'Password reset email sent. Please check your inbox and spam folder.',
      };
    } catch (error) {
      return { ok: false, message: formatFirebaseAuthError(error) };
    }
  };

  const logout = async () => {
    try {
      const { getCurrentDeviceTokenId } = await import('../lib/adminNotifications');
      const { deleteAdminFcmToken } = await import('../lib/firestoreService');
      const tokenId = await getCurrentDeviceTokenId();
      await deleteAdminFcmToken(tokenId);
    } catch {
      // Non-blocking cleanup
    }
    const { authMod, fb } = await loadFirebaseRuntime();
    await authMod.signOut(fb.auth);
    setUser(null);
    setProfile(null);
    setClaimIsAdmin(false);
  };

  const isAdmin = Boolean(
    user &&
      profile &&
      !profile.disabled &&
      (profile.role === 'admin' || claimIsAdmin || isVerifiedOwnerEmail(user))
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        disabledNotice,
        clearDisabledNotice: () => setDisabledNotice(null),
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signInAdminWithEmail,
        signInAdminWithGoogle,
        sendPasswordReset,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
