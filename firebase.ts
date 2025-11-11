// This is a global declaration for the Firebase object loaded from the script tag in index.html
declare const firebase: any;

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBbcnHSMOEfH6fs1x96TxkXtLLOFlG-ZqM",
  authDomain: "vicasbase-8de31.firebaseapp.com",
  databaseURL: "https://vicasbase-8de31-default-rtdb.firebaseio.com",
  projectId: "vicasbase-8de31",
  storageBucket: "vicasbase-8de31.firebasestorage.app",
  messagingSenderId: "424958485149",
  appId: "1:424958485149:web:5f6015bf7c48078860aa74",
  measurementId: "G-51HWGXQJ9K"
};

// Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

export const auth = firebase.auth();
export const database = firebase.database();
