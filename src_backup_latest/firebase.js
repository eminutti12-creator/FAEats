// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// PASTE YOUR CONFIG KEYS HERE
const firebaseConfig = {
    apiKey: "AIzaSyCdPY8pFGzuU5trMee5-kOcUO_6TQ3Iik8",
    authDomain: "faeats-2dba2.firebaseapp.com",
    projectId: "faeats-2dba2",
    storageBucket: "faeats-2dba2.firebasestorage.app",
    messagingSenderId: "1045641456665",
    appId: "1:1045641456665:web:fe68e0dd9d836370810e88"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// ENABLE OFFLINE PERSISTENCE
import { enableIndexedDbPersistence } from "firebase/firestore";
enableIndexedDbPersistence(db).catch((err) => {
    if (err.code == 'failed-precondition') {
        // Multiple tabs open, persistence can only be enabled in one tab at a time.
        console.warn("Firebase persistence failed: Multiple tabs open.");
    } else if (err.code == 'unimplemented') {
        // The current browser does not support all of the features required to enable persistence
        console.warn("Firebase persistence not supported in this browser.");
    }
});
