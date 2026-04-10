// firebase.js
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.12.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/12.12.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/12.12.0/firebase-firestore.js';

const firebaseConfig = {
    apiKey: "AIzaSyCuLqKTlhf929HBNakhCZdT_f_dacMGNmw",
    authDomain: "dailyrutine.firebaseapp.com",
    projectId: "dailyrutine",
    storageBucket: "dailyrutine.firebasestorage.app",
    messagingSenderId: "142079617235",
    appId: "1:142079617235:web:3f285725e62468742f8c26"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };