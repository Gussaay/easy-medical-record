// firebase.js
//
// The Easy Medical Record Firebase project. This project holds patient data
// only; it is never shared with the Child Health or Easy Pedia projects.
//
// The web config below is public by design (it ships in every page); what
// protects the data is Auth plus firestore.rules. Analytics is left out on
// purpose: no third-party tracking inside a medical record.
//
// Phase 2 adds Auth and Firestore with the offline persistent cache, the same
// way src/firebase.js does in the Child Health app. Until then the demo store
// (src/data/store.jsx) runs without touching Firebase.

import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyCntSdylj3C_zj-iWuqCM-RQ-6pZ5cmMIA',
  authDomain: 'easy-medical-records.firebaseapp.com',
  projectId: 'easy-medical-records',
  storageBucket: 'easy-medical-records.firebasestorage.app',
  messagingSenderId: '945203679085',
  appId: '1:945203679085:web:782700b0b3a84f742b9464',
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
// Offline-first: every write lands in the on-device persistent cache first
// (his standing rule: save on-device immediately, then sync), Firestore
// replays it when the connection returns. Multi-tab safe.
let _db = null;
export function db() {
  if (!_db) {
    try { _db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
    catch { _db = getFirestore(app); }
  }
  return _db;
}
