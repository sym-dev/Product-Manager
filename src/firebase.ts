/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { OperationType, FirestoreErrorInfo } from './types.ts';
import firebaseAppletConfig from '../firebase-applet-config.json';

// Support overriding via Vercel/Vite environment variables for custom domains, falling back to local auto-provisioned AI Studio config
const isVercelEnv = typeof window !== 'undefined' && window.location.hostname.includes('.vercel.app');

const actualConfig = isVercelEnv || import.meta.env.VITE_FIREBASE_PROJECT_ID === 'icon-manager-199c9'
  ? {
      apiKey: "AIzaSyB8rm_HzkzrN2UWlchaZISJ6yARY1mpv38",
      authDomain: "icon-manager-199c9.firebaseapp.com",
      projectId: "icon-manager-199c9",
      storageBucket: "icon-manager-199c9.firebasestorage.app",
      messagingSenderId: "889333693930",
      appId: "1:889333693930:web:bdf0800ff550580b6e8693",
    }
  : {
      apiKey: firebaseAppletConfig.apiKey,
      authDomain: firebaseAppletConfig.authDomain,
      projectId: firebaseAppletConfig.projectId,
      appId: firebaseAppletConfig.appId,
      storageBucket: firebaseAppletConfig.storageBucket,
      messagingSenderId: firebaseAppletConfig.messagingSenderId,
    };

export const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string) || actualConfig.apiKey,
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string) || actualConfig.authDomain,
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string) || actualConfig.projectId,
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string) || actualConfig.appId,
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string) || actualConfig.storageBucket,
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string) || actualConfig.messagingSenderId,
};

// Check if there is an explicit database ID override (empty string signifies standard/default DB instance)
const firestoreDatabaseId = typeof import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID === 'string'
  ? import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID
  : (isVercelEnv ? "" : firebaseAppletConfig.firestoreDatabaseId);

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firestoreDatabaseId || undefined); /* CRITICAL: The app will break without this line */
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Google Sign-In helper utilizing Popup as advised for sandboxed environment
export async function loginWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("Auth helper error:", error);
    throw error;
  }
}

// Google Sign-In helper utilizing Redirect to bypass Safari/Chrome cookie restrictions on Vercel
export async function loginWithGoogleRedirect() {
  try {
    await signInWithRedirect(auth, googleProvider);
  } catch (error) {
    console.error("Auth redirect helper error:", error);
    throw error;
  }
}

// Check redirect login results on mount
export async function handleRedirectResult() {
  try {
    const result = await getRedirectResult(auth);
    if (result) {
      return result.user;
    }
    return null;
  } catch (error) {
    console.error("Redirect login result error:", error);
    throw error;
  }
}

export async function logoutUser() {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Signout error:", error);
    throw error;
  }
}

// Check Firestore Connectivity as mandated by Firebase skill
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

// Mandatory global error handler for any Firestore calls
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
