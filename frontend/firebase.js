import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyB_f9cB1gRqGrFAvk0EvlFwpZwi__tMyRw",
  authDomain: "luct-reporting-app-de686.firebaseapp.com",
  projectId: "luct-reporting-app-de686",
  storageBucket: "luct-reporting-app-de686.firebasestorage.app",
  messagingSenderId: "247587320359",
  appId: "1:247587320359:web:4e18c600012ffe466f9402"
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);
export default app;