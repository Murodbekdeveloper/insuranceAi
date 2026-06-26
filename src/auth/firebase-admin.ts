import { Logger } from '@nestjs/common';
import {
  initializeApp,
  getApps,
  getApp,
  cert,
  type App,
} from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

const logger = new Logger('FirebaseAdmin');

/**
 * Firebase Admin — ID token'larni tekshirish uchun.
 * Service account (FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) berilsa
 * undan foydalanadi; aks holda faqat projectId bilan ishlaydi
 * (verifyIdToken faqat loyiha ID'sini talab qiladi, maxfiy kalit shart emas).
 */
function getFirebaseApp(): App {
  if (getApps().length) {
    return getApp();
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (clientEmail && privateKey && projectId) {
    logger.log('Firebase Admin: service account bilan ishga tushdi');
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }

  if (projectId) {
    logger.log(`Firebase Admin: projectId (${projectId}) bilan ishga tushdi`);
    return initializeApp({ projectId });
  }

  logger.warn('FIREBASE_PROJECT_ID sozlanmagan — Google orqali kirish ishlamaydi');
  return initializeApp();
}

export function getFirebaseAuth(): Auth {
  return getAuth(getFirebaseApp());
}
