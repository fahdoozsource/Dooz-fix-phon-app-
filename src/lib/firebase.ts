import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { UserSessionRecord, VerifiedFixRecord } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function subscribeToAuth(
  callback: (user: User | null, ready: boolean) => void,
): () => void {
  return onAuthStateChanged(auth, (user) => {
    callback(user, true);
  });
}

export async function signInWithGoogle(): Promise<User | null> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

function clampString(val: string, fallback: string, maxLen: number): string {
  const trimmed = (val || fallback).trim();
  return (trimmed.length > 0 ? trimmed : fallback).slice(0, maxLen);
}

export async function fetchPublicVerifiedFixes(): Promise<VerifiedFixRecord[]> {
  const path = 'verified_fixes';
  try {
    const q = query(
      collection(db, path),
      where('isPublicKnowledge', '==', true),
      limit(40),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        brand: String(d.brand ?? ''),
        model: String(d.model ?? ''),
        faultCategory: String(d.faultCategory ?? ''),
        faultDescription: String(d.faultDescription ?? ''),
        rootCause: String(d.rootCause ?? ''),
        safetyNotice: String(d.safetyNotice ?? ''),
        diagnosticSummary: String(d.diagnosticSummary ?? ''),
        steps: Array.isArray(d.steps) ? d.steps.map(String) : [],
        resolvedCount: typeof d.resolvedCount === 'number' ? d.resolvedCount : 1,
        updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
        source: 'firestore',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveVerifiedFixToFirestore(input: {
  brand: string;
  model: string;
  faultCategory: string;
  faultDescription: string;
  rootCause: string;
  safetyNotice: string;
  diagnosticSummary: string;
  steps: string[];
}): Promise<string | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const cleanSteps = input.steps
    .map((s) => s.trim().slice(0, 240))
    .filter((s) => s.length > 0)
    .slice(0, 12);

  if (cleanSteps.length === 0) return null;

  const fixId = sanitizeId(`fix_${input.brand}_${input.model}_${Date.now()}`);
  const path = `verified_fixes/${fixId}`;

  try {
    await setDoc(doc(db, 'verified_fixes', fixId), {
      brand: clampString(input.brand, 'Unknown', 60),
      model: clampString(input.model, 'Smartphone', 100),
      faultCategory: clampString(input.faultCategory, 'Power & Charging', 80),
      faultDescription: clampString(input.faultDescription, 'Hardware issue', 400),
      rootCause: clampString(input.rootCause, 'Verified repair fix', 300),
      safetyNotice: clampString(
        input.safetyNotice,
        'Power off device and disconnect battery before servicing.',
        400,
      ),
      diagnosticSummary: clampString(input.diagnosticSummary, 'Confirmed via DooZ scan.', 300),
      steps: cleanSteps,
      authorId: sanitizeId(user.uid),
      isPublicKnowledge: true,
      resolvedCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fixId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createDiagnosticSessionInFirestore(input: {
  brand: string;
  model: string;
  faultDescription: string;
  rootCause: string;
  safetyNotice: string;
  totalSteps: number;
}): Promise<string | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const sessionId = sanitizeId(`sess_${user.uid.slice(0, 12)}_${Date.now()}`);
  const path = `diagnostic_sessions/${sessionId}`;

  try {
    await setDoc(doc(db, 'diagnostic_sessions', sessionId), {
      ownerId: sanitizeId(user.uid),
      brand: clampString(input.brand, 'Unknown', 60),
      model: clampString(input.model, 'Smartphone', 100),
      faultDescription: clampString(input.faultDescription, 'Hardware fault', 400),
      rootCause: clampString(input.rootCause, 'Pending confirmation', 300),
      safetyNotice: clampString(
        input.safetyNotice,
        'Disconnect battery before internal servicing.',
        400,
      ),
      outcome: 'in_progress',
      completedSteps: 0,
      totalSteps: Math.max(0, Math.min(20, input.totalSteps)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return sessionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDiagnosticSessionOutcome(
  sessionId: string,
  updates: {
    outcome: 'in_progress' | 'resolved' | 'not_resolved';
    completedSteps: number;
    totalSteps: number;
    rootCause: string;
    safetyNotice: string;
  },
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !sessionId) return;

  const safeSessionId = sanitizeId(sessionId);
  const path = `diagnostic_sessions/${safeSessionId}`;

  try {
    await updateDoc(doc(db, 'diagnostic_sessions', safeSessionId), {
      outcome: updates.outcome,
      completedSteps: Math.max(0, Math.min(updates.completedSteps, updates.totalSteps)),
      totalSteps: Math.max(0, updates.totalSteps),
      rootCause: clampString(updates.rootCause, 'Diagnosed fault', 300),
      safetyNotice: clampString(updates.safetyNotice, 'Follow ESD safety.', 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserDiagnosticSessions(uid: string): Promise<UserSessionRecord[]> {
  const path = 'diagnostic_sessions';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', sanitizeId(uid)),
      limit(25),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          brand: String(d.brand ?? ''),
          model: String(d.model ?? ''),
          faultDescription: String(d.faultDescription ?? ''),
          rootCause: String(d.rootCause ?? ''),
          safetyNotice: String(d.safetyNotice ?? ''),
          outcome: (d.outcome as UserSessionRecord['outcome']) ?? 'in_progress',
          completedSteps: typeof d.completedSteps === 'number' ? d.completedSteps : 0,
          totalSteps: typeof d.totalSteps === 'number' ? d.totalSteps : 0,
          updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : new Date().toISOString(),
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
