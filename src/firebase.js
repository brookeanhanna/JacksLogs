// src/firebase.js
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAsp81B3p__L_AWUvyx8NYpkJ6hrFvNppA",
  authDomain: "jackslogs-8968a.firebaseapp.com",
  projectId: "jackslogs-8968a",
  storageBucket: "jackslogs-8968a.firebasestorage.app",
  messagingSenderId: "907000544126",
  appId: "1:907000544126:web:c39151f2aee0103800112f",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
