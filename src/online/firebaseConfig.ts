/**
 * Firebase web app config (PATCH 90, Google sign-in). These values are PUBLIC client settings
 * (Firebase Console > Project settings > General > Your apps > Web app), not secrets: access is
 * guarded by the Realtime Database rules. While apiKey is empty, Google sign-in is hidden and every
 * player is a guest.
 */
export const FIREBASE_WEB_CONFIG = {
  apiKey: 'AIzaSyB_72F-gREoZxuWvt-eDlgTC23pYAI7c6s',
  authDomain: 'reindeer-7a802.firebaseapp.com',
  projectId: 'reindeer-7a802',
  databaseURL: 'https://reindeer-7a802-default-rtdb.asia-southeast1.firebasedatabase.app'
};
