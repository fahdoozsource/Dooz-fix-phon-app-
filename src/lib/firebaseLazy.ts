// Firebase (Auth + Firestore) is big. Load it only after the first screen is painted, so the app opens fast.
// Same function names as ./firebase, so callers only change their import path.
import type { User } from 'firebase/auth';

type FB = typeof import('./firebase');
let mod: Promise<FB> | null = null;
const load = (): Promise<FB> => (mod ??= import('./firebase'));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const lazy = <K extends keyof FB>(name: K) => ((...args: any[]) => load().then((m) => (m[name] as any)(...args))) as FB[K];

export const signInWithGoogle = lazy('signInWithGoogle');
export const signOutUser = lazy('signOutUser');
export const testFirestoreConnection = lazy('testFirestoreConnection');
export const fetchPublicVerifiedFixes = lazy('fetchPublicVerifiedFixes');
export const saveVerifiedFixToFirestore = lazy('saveVerifiedFixToFirestore');
export const createDiagnosticSessionInFirestore = lazy('createDiagnosticSessionInFirestore');
export const updateDiagnosticSessionOutcome = lazy('updateDiagnosticSessionOutcome');
export const fetchUserDiagnosticSessions = lazy('fetchUserDiagnosticSessions');

const afterFirstPaint = (fn: () => void) => {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(fn, { timeout: 2500 });
  else setTimeout(fn, 800);
};

// Auth listener starts after the UI is on screen; returns an unsubscribe function right away.
export function subscribeToAuth(callback: (user: User | null, ready: boolean) => void): () => void {
  let off: () => void = () => {};
  let cancelled = false;
  afterFirstPaint(() => {
    load()
      .then((m) => {
        if (!cancelled) off = m.subscribeToAuth(callback);
      })
      .catch(() => {
        if (!cancelled) callback(null, true);
      });
  });
  return () => {
    cancelled = true;
    off();
  };
}
