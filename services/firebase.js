import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCSrXm3fhOE7DUYpm-Ya35cd411jtrC-WY",
  authDomain: "los-primos-jersey.firebaseapp.com",
  projectId: "los-primos-jersey",
  storageBucket: "los-primos-jersey.firebasestorage.app",
  messagingSenderId: "416044077942",
  appId: "1:416044077942:web:5f552ef5beddd8d74ba057",
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app),
  storage = getStorage(app),
  auth = getAuth(app);

export {
  initializeApp,
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  writeBatch,
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  db,
  storage,
  auth,
};
