// Centralized Firebase initialization for Next.js web app (Firestore-first)
// - Exports: app, db (Firestore)
// - Also exports: auth, storage for future use

import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { FirebaseStorage, getStorage } from 'firebase/storage';

// Prefer Next.js public env vars (safe for client bundles); fall back to provided defaults.
// Note: These values are public and not secrets. Do NOT put private keys here.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? 'AIzaSyBJLuJ1dxNmap6vL21xfPKvIMzAFpg2eYk',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? 'learn-language-app-dc250.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'learn-language-app-dc250',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? 'learn-language-app-dc250.appspot.com',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '698409344975',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '1:698409344975:web:fb6a7b83d215f43beefcba',
};

// Ensure singleton in Next.js fast refresh / SSR environments
const app: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Core services
const db: Firestore = getFirestore(app);
const auth: Auth = getAuth(app);
const storage: FirebaseStorage = getStorage(app);

export { app, auth, db, storage };

// If you want to connect to emulators in development, you can do so here, e.g.:
// import { connectFirestoreEmulator } from 'firebase/firestore';
// if (process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === '1') {
//   connectFirestoreEmulator(db, '127.0.0.1', 8080);
// }
