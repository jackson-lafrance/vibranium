import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Ensure AsyncStorage is set up before initializing Firebase
import './utils/asyncStorageSetup';

// Your Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyDEyuf4Soj1WmEv2eu1M5BCl6OihUab3CQ",
  authDomain: "vibranium-2a4cd.firebaseapp.com",
  projectId: "vibranium-2a4cd",
  storageBucket: "vibranium-2a4cd.firebasestorage.app",
  messagingSenderId: "1031107097698",
  appId: "1:1031107097698:web:8c1e5954bdbf1eb2e14d3b",
  measurementId: "G-2PQQ8BV6N7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth - persistence is automatic when AsyncStorage is available
const auth = getAuth(app);

// Initialize Firestore
const db = getFirestore(app);

export { auth, db };
export default app;
