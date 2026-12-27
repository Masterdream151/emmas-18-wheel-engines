// Firebase layer: anonymous sign-in, email login, and the online copy of a save. No game code in here.
// `npm run build:firebase` bundles this with the SDK into firebase.bundle.js.
import { initializeApp } from "firebase/app";
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, connectAuthEmulator, EmailAuthProvider, signInAnonymously, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, linkWithCredential, reauthenticateWithCredential, sendPasswordResetEmail, signOut, deleteUser
} from "firebase/auth";
import { getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp, connectFirestoreEmulator } from "firebase/firestore/lite";
import config from "./firebase-config.js";

const app = initializeApp(config), db = getFirestore(app);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
if (config.emulators) {                                // local testing only
  connectAuthEmulator(auth, config.emulators.auth, { disableWarnings: true });
  connectFirestoreEmulator(db, ...config.emulators.firestore);
}
const save = uid => doc(db, "saves", uid), as = u => u && { uid: u.uid, email: u.email || "" };

/* ---- players: {uid, email}, where email is empty for someone who hasn't made a login ---- */
export const player = () => as(auth.currentUser);
export const ready = async () => { await auth.authStateReady(); return player(); };
export const guest = async () => as((await signInAnonymously(auth)).user);      // the same guest if there already is one
/* turns the guest into a full account with the same uid, so their online save carries straight over */
export const signUp = async (email, password) => as((auth.currentUser?.isAnonymous
  ? await linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password))
  : await createUserWithEmailAndPassword(auth, email, password)).user);
export const logIn = async (email, password) => as((await signInWithEmailAndPassword(auth, email, password)).user);
export const resetPassword = email => sendPasswordResetEmail(auth, email);
export const logOut = () => signOut(auth);
/* checks the password first: nothing is erased unless that works */
export async function deleteAccount(password) {
  const u = auth.currentUser;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
  await deleteDoc(save(u.uid)); await deleteUser(u);
}

/* ---- saves: one document per player at /saves/{uid} ---- */
export const saveGame = (uid, data) => setDoc(save(uid), { data, updatedAt: serverTimestamp() });
export async function loadGame(uid) { const d = await getDoc(save(uid)); return d.exists() ? d.data().data : null; }
