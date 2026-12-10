import { useEffect, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../services/firebaseClient.js';
import {
  clearUserLocalSessionData,
  setLastSignedInUid,
} from '../utils/storage.js';
import { clearSensitiveLocalSettings } from '../utils/settings.js';
import { logError, logWarn } from '../utils/logger.js';
import {
  clearAdminCaches,
  resolveUserRole,
  subscribeUserRole,
  upsertUserProfile,
} from '../services/cloudSyncService.js';

function mapUser(fbUser) {
  if (!fbUser) return null;
  return {
    uid: fbUser.uid,
    email: fbUser.email || '',
    displayName: fbUser.displayName || '',
    photoURL: fbUser.photoURL || '',
  };
}

export function useCloudAuth({ showToast } = {}) {
  const [user, setUser] = useState(() => mapUser(auth?.currentUser || null));
  const [authReady, setAuthReady] = useState(() => !auth);
  const [authBusy, setAuthBusy] = useState(false);
  const [roleState, setRoleState] = useState(() => ({
    uid: auth?.currentUser?.uid || null,
    role: auth?.currentUser ? resolveUserRole(mapUser(auth.currentUser)) : null,
  }));

  const showToastRef = useRef(showToast);
  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  useEffect(() => {
    if (!auth) {
      return undefined;
    }

    getRedirectResult(auth).catch((err) => {
      if (err?.code === 'auth/unauthorized-domain') {
        showToastRef.current?.(
          'આ ડોમેન Firebase Authorized Domains માં ઉમેરેલું નથી.'
        );
      }
    });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      const mapped = mapUser(fbUser);
      setUser(mapped);
      setAuthReady(true);
      if (mapped?.uid) {
        upsertUserProfile(mapped).catch((err) =>
          logWarn('Profile sync skipped', err)
        );
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user?.uid) return undefined;

    const unsubRole = subscribeUserRole(user, {
      onRoleChange: (nextRole) => {
        setRoleState({ uid: user.uid, role: nextRole });
      },
      onError: (err) => {
        logWarn('Role subscription fallback', err);
      },
    });

    return () => unsubRole();
  }, [user]);

  const role = user?.uid
    ? roleState.uid === user.uid
      ? roleState.role
      : resolveUserRole(user, null)
    : null;
  const isAdmin = role === 'admin';

  const signInWithGoogle = async () => {
    if (!auth || !googleProvider) {
      showToast?.('Firebase Auth ઉપલબ્ધ નથી.');
      return false;
    }
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast?.('Google એકાઉન્ટથી લોગિન સફળ!');
      return true;
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return true;
        } catch (redirErr) {
          logError('Google redirect login failed', redirErr);
          showToast?.('Google લોગિન નિષ્ફળ ગયું.');
          return false;
        }
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return false;
      }
      if (code === 'auth/unauthorized-domain') {
        showToast?.(
          'Firebase Console → Authentication → Authorized domains માં આ ડોમેન ઉમેરો.'
        );
        return false;
      }
      if (code === 'auth/operation-not-allowed') {
        showToast?.(
          'Firebase Console માં Google Sign-In ચાલુ (Enable) કરો.'
        );
        return false;
      }
      logError('Google sign-in error', err);
      showToast?.('Google લોગિન થઈ શક્યું નહીં — કનેક્શન તપાસો.');
      return false;
    } finally {
      setAuthBusy(false);
    }
  };

  const signOutUser = async (onAfterSignOut) => {
    if (!auth) return;
    setAuthBusy(true);
    try {
      await signOut(auth);
      clearAdminCaches();
      clearUserLocalSessionData();
      clearSensitiveLocalSettings();
      setLastSignedInUid(null);
      onAfterSignOut?.();
      showToast?.('લોગઆઉટ થઈ ગયું.');
    } catch (err) {
      logError('Sign-out error', err);
      showToast?.('લોગઆઉટ કરવામાં ભૂલ આવી.');
    } finally {
      setAuthBusy(false);
    }
  };

  return {
    user,
    role,
    isAdmin,
    authReady,
    authBusy,
    isFirebaseReady: Boolean(auth),
    signInWithGoogle,
    signOutUser,
  };
}
