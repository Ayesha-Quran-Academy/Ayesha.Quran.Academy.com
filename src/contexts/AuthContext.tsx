import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  getIdTokenResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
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
  const userRef = doc(db, 'users', firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;

  let claimIsAdmin = false;
  try {
    const tokenResult = await getIdTokenResult(firebaseUser);
    claimIsAdmin = tokenResult.claims?.role === 'admin' || tokenResult.claims?.admin === true;
  } catch {
    claimIsAdmin = false;
  }

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, newProfileData);
    const createdSnap = await getDoc(userRef);
    if (createdSnap.exists()) {
      return { profile: createdSnap.data() as UserProfile, claimIsAdmin };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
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
        await signOut(auth);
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
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      void loadUserState(firebaseUser);
    });
    return unsubscribe;
  }, [loadUserState]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await loadUserState(auth.currentUser);
    }
  }, [loadUserState]);

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<AuthActionResult> => {
    setDisabledNotice(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const { profile: loaded } = await ensureAndLoadUserProfile(cred.user);
      if (loaded.disabled) {
        await signOut(auth);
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
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: trimmedName.slice(0, 120) });
      const { profile: loaded } = await ensureAndLoadUserProfile(cred.user, trimmedName);
      setProfile(loaded);
      try {
        await sendEmailVerification(cred.user);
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
      const cred = await signInWithPopup(auth, googleProvider);
      const { profile: loaded, claimIsAdmin: claim } = await ensureAndLoadUserProfile(
        cred.user
      );
      if (loaded.disabled) {
        await signOut(auth);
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
    const { profile: loaded, claimIsAdmin: claim } = await ensureAndLoadUserProfile(
      firebaseUser
    );
    if (loaded.disabled) {
      await signOut(auth);
      return { ok: false, message: 'This administrator account is disabled.' };
    }
    const hasAdminPrivilege = loaded.role === 'admin' || claim;
    if (!hasAdminPrivilege) {
      await signOut(auth);
      setUser(null);
      setProfile(null);
      setClaimIsAdmin(false);
      return {
        ok: false,
        message:
          'Access denied. Only accounts assigned role "admin" in Firestore (or admin custom claim) can sign in here.',
      };
    }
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
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return await verifyAdminEligibility(cred.user);
    } catch (error) {
      return { ok: false, message: formatFirebaseAuthError(error) };
    }
  };

  const signInAdminWithGoogle = async (): Promise<AuthActionResult> => {
    setDisabledNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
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
      await sendPasswordResetEmail(auth, trimmed);
      return {
        ok: true,
        message: 'Password reset email sent. Please check your inbox and spam folder.',
      };
    } catch (error) {
      return { ok: false, message: formatFirebaseAuthError(error) };
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
    setClaimIsAdmin(false);
  };

  const isAdmin = Boolean(
    user && profile && !profile.disabled && (profile.role === 'admin' || claimIsAdmin)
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
