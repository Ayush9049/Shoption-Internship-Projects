import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';

/**
 * Firebase Client Configuration for LeadLens Enterprise Owner Portal
 *
 * Security Note:
 * Only public Firebase Web SDK credentials from NEXT_PUBLIC_* are used here.
 * Service account private keys and admin credentials must NEVER be imported,
 * exposed, or utilized on the client-side.
 */
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim(),
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim(),
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim(),
};

/**
 * Check whether Firebase configuration is present
 */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.projectId && firebaseConfig.apiKey
);

/**
 * Singleton Firebase App Initialization
 * Ensures only one instance exists across hot reloads and renders.
 */
export const app: FirebaseApp | null = isFirebaseConfigured
  ? (getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;

/**
 * Singleton Firestore Database Instance
 */
export const db: Firestore | null = app ? getFirestore(app) : null;

/**
 * Maintenance Mode Firestore Constants
 */
export const MAINTENANCE_CONFIG = {
  COLLECTION: 'maintenance',
  DOCUMENT: 'mode',
  FIELD_KEY: 'Leadlens-Enterprise-Owner-Portal',
} as const;
