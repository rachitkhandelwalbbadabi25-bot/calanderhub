import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase';
import { findRosterMember, isCalendarEditorEmail, COUNCIL_STARTER_PASS } from './roster';
import {
  createGoogleCalendarInvite,
  getGoogleCalendarToken,
  setGoogleCalendarToken,
} from './googleCalendar';

export function toAuthEmail(input) {
  const clean = String(input || '').trim().toLowerCase();
  if (clean.includes('@')) return clean;
  return `${clean}@councilflow.app`;
}

function getDateOffset(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

async function seedInitialEventsIfEmpty(user) {
  const snap = await getDocs(query(collection(db, 'events'), limit(1)));
  if (!snap.empty) return;

  const seedEvents = [
    {
      title: 'NHRDN Tech & Ops Portal Sync',
      department: 'Operations',
      date: getDateOffset(0),
      startTime: '17:00',
      endTime: '18:30',
      status: 'In Progress',
      priority: 'High',
      assignee: 'Bansham Gupta & Rachit Khandelwal',
      location: 'Tech Lab',
      description: 'Verify NHRDN Mathura Chapter portal deployment and member access.',
    },
    {
      title: 'Media & Branding Launch Reel',
      department: 'Media',
      date: getDateOffset(0),
      startTime: '14:00',
      endTime: '16:00',
      status: 'Scheduled',
      priority: 'High',
      assignee: 'Vidhi Bathija & Krishna Gupta',
      location: 'Campus Quad',
      description: 'Shoot council intro reel and branding assets for NHRDN Mathura Chapter.',
    },
    {
      title: 'Core Council Executive Alignment',
      department: 'Core Council',
      date: getDateOffset(1),
      startTime: '11:00',
      endTime: '12:30',
      status: 'Scheduled',
      priority: 'Critical',
      assignee: 'Aditya Chauhan, Nrisingha Kripa Das & Brajika Poudel',
      location: 'Conference Room A',
      description: 'Monthly roadmap, treasury sign-off, and faculty review with Sushmita Ma\'am.',
    },
  ];

  const now = new Date().toISOString();
  for (const ev of seedEvents) {
    const ref = await addDoc(collection(db, 'events'), {
      ...ev,
      createdBy: user.id,
      createdByName: user.name,
      updatedBy: user.id,
      updatedByName: user.name,
      updatedAt: now,
    });
    await addDoc(collection(db, 'auditLogs'), {
      timestamp: now,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'CREATED',
      targetType: 'Event',
      targetId: ref.id,
      targetTitle: ev.title,
      department: ev.department,
      details: `Initial schedule for ${ev.date} (${ev.startTime}–${ev.endTime})`,
    });
  }
}

function formatAuthError(err) {
  if (err?.code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is disabled in Firebase. Open Firebase Console → Authentication → Sign-in method → Enable "Email/Password" and Save.';
  }
  if (err?.code === 'auth/invalid-credential' || err?.code === 'auth/wrong-password') {
    return 'Incorrect password for this Email ID.';
  }
  return err?.message || 'Authentication failed.';
}

export async function loginWithId(usernameOrEmail, password) {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* keys to .env.local or Vercel.');
  }
  const email = toAuthEmail(usernameOrEmail);
  const shortId = email.split('@')[0];
  const rosterEntry = findRosterMember(usernameOrEmail) || findRosterMember(email);
  if (!rosterEntry) {
    throw new Error('Access Denied: Only authorized NHRDN 2026 council email IDs can sign in.');
  }

  let cred;
  try {
    cred = await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    if (err?.code === 'auth/operation-not-allowed') {
      throw new Error(formatAuthError(err));
    }
    // Auto-provision official NHRDN roster members on first login with starter password (or admin123 for Sushmita Ma'am)
    const isValidStarter =
      rosterEntry &&
      (password === COUNCIL_STARTER_PASS || (rosterEntry.email === 'sushmita@councilflow.app' && password === 'admin123'));

    if (isValidStarter) {
      try {
        cred = await createUserWithEmailAndPassword(auth, email, password);
      } catch (createErr) {
        throw new Error(formatAuthError(createErr));
      }
      const profile = {
        id: cred.user.uid,
        username: shortId,
        email,
        name: rosterEntry.name,
        title: rosterEntry.title,
        teamCategory: rosterEntry.teamCategory,
        role: rosterEntry.role,
        department: rosterEntry.department,
        gsControl: rosterEntry.gsControl,
        avatarColor: rosterEntry.avatarColor,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', cred.user.uid), profile);
      await seedInitialEventsIfEmpty(profile);
      return profile;
    }
    throw new Error(formatAuthError(err));
  }

  const userSnap = await getDoc(doc(db, 'users', cred.user.uid));
  if (userSnap.exists()) {
    return { id: cred.user.uid, ...userSnap.data() };
  }

  const profile = {
    id: cred.user.uid,
    username: shortId,
    email,
    name: rosterEntry?.name || shortId,
    title: rosterEntry?.title || 'Team Member',
    teamCategory: rosterEntry?.teamCategory || 'Media',
    role: rosterEntry?.role || 'media',
    department: rosterEntry?.department || 'Media',
    gsControl: rosterEntry?.gsControl || false,
    avatarColor: rosterEntry?.avatarColor || '#4F46E5',
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'users', cred.user.uid), profile);
  return profile;
}

export async function signUpMember({ username, password, name, department, title }) {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* keys to .env.local or Vercel.');
  }
  const email = toAuthEmail(username);
  const cleanUsername = email.split('@')[0];
  const rosterEntry = findRosterMember(username) || findRosterMember(email);
  if (!rosterEntry) {
    throw new Error('Access Denied: Only authorized NHRDN 2026 council email IDs can register.');
  }

  const chosenDept = rosterEntry?.department || (department === 'Operations' ? 'Operations' : 'Media');
  const assignedRole = rosterEntry?.role || (chosenDept === 'Operations' ? 'operations' : 'media');

  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, email, password);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
  const profile = {
    id: cred.user.uid,
    username: cleanUsername,
    email,
    name: rosterEntry?.name || String(name).trim(),
    title: rosterEntry?.title || (title ? String(title).trim() : `${chosenDept} Member`),
    teamCategory: rosterEntry?.teamCategory || chosenDept,
    role: assignedRole,
    department: chosenDept,
    gsControl: rosterEntry?.gsControl || false,
    avatarColor: rosterEntry?.avatarColor || (chosenDept === 'Operations' ? '#0284C7' : '#E11D48'),
    createdAt: new Date().toISOString(),
  };

  await setDoc(doc(db, 'users', cred.user.uid), profile);
  await addDoc(collection(db, 'auditLogs'), {
    timestamp: new Date().toISOString(),
    actorId: profile.id,
    actorName: profile.name,
    actorRole: profile.role,
    action: 'SIGNED_UP',
    targetType: 'Account',
    targetId: profile.id,
    targetTitle: `${profile.name} (${profile.email})`,
    department: profile.department,
    details: `Activated ${profile.title} account (${profile.teamCategory}).`,
  });

  await seedInitialEventsIfEmpty(profile);
  return profile;
}

export async function completeGoogleRedirectIfPending() {
  if (!isFirebaseConfigured || !auth) return;
  try {
    const cred = await getRedirectResult(auth);
    if (!cred) return;
    const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
    if (oauthCred?.accessToken) {
      setGoogleCalendarToken(oauthCred.accessToken);
    }
  } catch (err) {
    console.error('Google redirect completion error:', err);
  }
}

export async function loginWithGoogle() {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured. Add VITE_FIREBASE_* keys to .env.local or Vercel.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  let cred;
  try {
    cred = await signInWithPopup(auth, provider);
  } catch (err) {
    if (
      err?.code === 'auth/popup-blocked' ||
      err?.code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw new Error(formatAuthError(err));
  }
  const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
  if (oauthCred?.accessToken) {
    setGoogleCalendarToken(oauthCred.accessToken);
  }
  const fbUser = cred.user;
  const email = (fbUser.email || '').toLowerCase();
  const shortId = email.split('@')[0];
  const rosterEntry = findRosterMember(email);
  if (!rosterEntry) {
    await signOut(auth);
    throw new Error(`Access Denied: ${email} is not in the authorized NHRDN 2026 council directory.`);
  }

  const userRef = doc(db, 'users', fbUser.uid);
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const existing = { id: fbUser.uid, ...userSnap.data() };
      if (rosterEntry && existing.role !== rosterEntry.role) {
        const synced = {
          ...existing,
          name: rosterEntry.name,
          title: rosterEntry.title,
          teamCategory: rosterEntry.teamCategory,
          role: rosterEntry.role,
          department: rosterEntry.department,
          gsControl: rosterEntry.gsControl,
          avatarColor: rosterEntry.avatarColor,
        };
        await setDoc(userRef, synced, { merge: true });
        return synced;
      }
      return existing;
    }
  } catch (err) {
    console.error('Firestore read user failed:', err);
  }

  const profile = {
    id: fbUser.uid,
    username: shortId,
    email,
    name: rosterEntry?.name || fbUser.displayName || shortId,
    title: rosterEntry?.title || 'Team Member',
    teamCategory: rosterEntry?.teamCategory || 'Media',
    role: rosterEntry?.role || 'media',
    department: rosterEntry?.department || 'Media',
    gsControl: rosterEntry?.gsControl || false,
    avatarColor: rosterEntry?.avatarColor || '#4F46E5',
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(userRef, profile);
    await addDoc(collection(db, 'auditLogs'), {
      timestamp: new Date().toISOString(),
      actorId: profile.id,
      actorName: profile.name,
      actorRole: profile.role,
      action: 'SIGNED_UP',
      targetType: 'Account',
      targetId: profile.id,
      targetTitle: `${profile.name} (${profile.email})`,
      department: profile.department,
      details: `Signed in via Google (${profile.title}).`,
    });
    await seedInitialEventsIfEmpty(profile);
  } catch (err) {
    console.error('Firestore write user/seed failed:', err);
  }
  return profile;
}

export async function logoutUser() {
  if (auth) await signOut(auth);
}

export function subscribeToAuth(callback) {
  if (!isFirebaseConfigured || !auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      callback(null);
      return;
    }
    const rosterEntry = findRosterMember(fbUser.email);
    if (!rosterEntry) {
      await signOut(auth);
      callback(null);
      return;
    }
    const immediateProfile = {
      id: fbUser.uid,
      username: (fbUser.email || '').split('@')[0],
      email: fbUser.email,
      name: rosterEntry?.name || fbUser.displayName || fbUser.email?.split('@')[0] || 'Member',
      title: rosterEntry?.title || 'Team Member',
      teamCategory: rosterEntry?.teamCategory || 'Operations',
      role: rosterEntry?.role || 'operations',
      department: rosterEntry?.department || 'Operations',
      gsControl: rosterEntry?.gsControl || false,
      avatarColor: rosterEntry?.avatarColor || '#0284C7',
    };
    // Deliver immediately so workspace renders in 0ms without waiting on Firestore roundtrip
    callback(immediateProfile);

    try {
      const userRef = doc(db, 'users', fbUser.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        if (rosterEntry && data.role !== rosterEntry.role) {
          const synced = { ...data, ...immediateProfile };
          await setDoc(userRef, synced, { merge: true });
          callback(synced);
        } else {
          callback({ id: fbUser.uid, ...data });
        }
      }
    } catch (err) {
      console.error('Firestore user profile sync failed:', err);
    }
  });
}

export async function updateOwnProfile(currentUser, { name, title, department, newPassword }) {
  if (newPassword && String(newPassword).trim().length > 0) {
    if (String(newPassword).trim().length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    if (auth?.currentUser) {
      await updatePassword(auth.currentUser, String(newPassword).trim());
    }
  }
  const cleanDept = department === 'Media' ? 'Media' : 'Operations';
  const nextRole =
    currentUser.role === 'gs_control' || currentUser.role === 'core_council'
      ? currentUser.role
      : cleanDept === 'Media'
        ? 'media'
        : 'operations';

  const updates = {
    name: String(name || currentUser.name).trim(),
    title: String(title || currentUser.title).trim(),
    department:
      currentUser.role === 'gs_control' || currentUser.role === 'core_council'
        ? currentUser.department
        : cleanDept,
    teamCategory: cleanDept === 'Media' ? 'Media & Branding' : 'Operations & Tech',
    role: nextRole,
    avatarColor: cleanDept === 'Media' ? '#E11D48' : '#0284C7',
  };

  if (db) {
    await setDoc(doc(db, 'users', currentUser.id), updates, { merge: true });
  }
  return { ...currentUser, ...updates };
}

export function subscribeToEvents(callback, onError) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, 'events'),
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback(items);
    },
    (err) => {
      console.error('Firestore events error:', err);
      onError?.(err.message);
    }
  );
}

export async function connectGoogleCalendarScope() {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase is not configured.');
  }
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/calendar.events');
  provider.setCustomParameters({ prompt: 'consent' });
  const cred = await signInWithPopup(auth, provider);
  const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
  if (!oauthCred?.accessToken) {
    throw new Error('Could not obtain Google Calendar permission token.');
  }
  setGoogleCalendarToken(oauthCred.accessToken);
  return oauthCred.accessToken;
}

export async function createCalendarEvent(formData, user, options = {}) {
  if (!canUserEditCalendar(user)) {
    throw new Error('Permission denied: Only Rachit, Vaishnavi, and Nrisingha can add tasks to the calendar.');
  }

  let googleResult = { synced: false };
  if (options.syncGoogleCalendar) {
    const token = getGoogleCalendarToken();
    if (token) {
      try {
        googleResult = await createGoogleCalendarInvite(
          formData,
          token,
          options.notifyScope || 'track'
        );
      } catch (err) {
        googleResult = { synced: false, error: err.message };
      }
    } else {
      googleResult = { synced: false, error: 'Google Calendar not connected (signed in without Calendar scope).' };
    }
  }

  const now = new Date().toISOString();
  const payload = {
    ...formData,
    googleEventLink: googleResult.googleEventLink || '',
    googleSynced: Boolean(googleResult.synced),
    createdBy: user.id,
    createdByName: user.name,
    updatedBy: user.id,
    updatedByName: user.name,
    updatedAt: now,
  };
  const ref = await addDoc(collection(db, 'events'), payload);
  await addDoc(collection(db, 'auditLogs'), {
    timestamp: now,
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'CREATED',
    targetType: 'Event',
    targetId: ref.id,
    targetTitle: formData.title,
    department: formData.department,
    details: `Scheduled for ${formData.date} (${formData.startTime}–${formData.endTime}) • Priority: ${formData.priority}${
      googleResult.synced ? ` • Google Calendar invites sent (${googleResult.attendeeCount})` : ''
    }`,
  });

  return { id: ref.id, googleResult };
}

export async function updateCalendarEvent(eventId, formData, existingEvent, user) {
  if (!canUserEditDepartment(user, existingEvent.department) || !canUserEditDepartment(user, formData.department)) {
    throw new Error(`Permission denied: You cannot edit ${existingEvent.department} events.`);
  }
  const trackedFields = ['title', 'department', 'date', 'startTime', 'endTime', 'status', 'priority', 'assignee', 'location'];
  const changes = [];
  for (const field of trackedFields) {
    if (formData[field] !== undefined && formData[field] !== existingEvent[field]) {
      changes.push(`${field}: "${existingEvent[field]}" → "${formData[field]}"`);
    }
  }
  if (formData.description !== undefined && formData.description !== existingEvent.description) {
    changes.push('updated description');
  }

  const now = new Date().toISOString();
  await updateDoc(doc(db, 'events', eventId), {
    ...formData,
    updatedBy: user.id,
    updatedByName: user.name,
    updatedAt: now,
  });
  await addDoc(collection(db, 'auditLogs'), {
    timestamp: now,
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'UPDATED',
    targetType: 'Event',
    targetId: eventId,
    targetTitle: formData.title,
    department: formData.department,
    details: changes.length > 0 ? changes.join('; ') : 'Saved event details.',
  });
}

export async function deleteCalendarEvent(existingEvent, user) {
  if (!canUserEditDepartment(user, existingEvent.department)) {
    throw new Error(`Permission denied: You cannot delete ${existingEvent.department} events.`);
  }
  await deleteDoc(doc(db, 'events', existingEvent.id));
  await addDoc(collection(db, 'auditLogs'), {
    timestamp: new Date().toISOString(),
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'DELETED',
    targetType: 'Event',
    targetId: existingEvent.id,
    targetTitle: existingEvent.title,
    department: existingEvent.department,
    details: `Removed event originally scheduled for ${existingEvent.date}.`,
  });
}

export function subscribeToGSReport(callback) {
  if (!db) return () => {};
  let latestLogs = [];
  let latestUsers = [];

  const unsubLogs = onSnapshot(
    query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(60)),
    (snap) => {
      latestLogs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callback({ auditLogs: latestLogs, users: latestUsers, ready: true });
    }
  );
  const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
    latestUsers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    callback({ auditLogs: latestLogs, users: latestUsers, ready: true });
  });

  return () => {
    unsubLogs();
    unsubUsers();
  };
}

export async function updateMemberPermissions(targetUser, updates, actorUser) {
  const changes = [];
  const next = { ...updates };
  if (updates.role && updates.role !== targetUser.role) {
    changes.push(`role: ${targetUser.role} → ${updates.role}`);
    if (updates.role === 'core_council' || updates.role === 'gs_control') next.department = 'Core Council';
    if (updates.role === 'media') next.department = 'Media';
    if (updates.role === 'operations') next.department = 'Operations';
  }
  if (typeof updates.gsControl === 'boolean' && updates.gsControl !== targetUser.gsControl) {
    changes.push(`GS Control: ${targetUser.gsControl} → ${updates.gsControl}`);
  }

  await updateDoc(doc(db, 'users', targetUser.id), next);
  if (changes.length > 0) {
    await addDoc(collection(db, 'auditLogs'), {
      timestamp: new Date().toISOString(),
      actorId: actorUser.id,
      actorName: actorUser.name,
      actorRole: actorUser.role,
      action: 'ROLE_CHANGED',
      targetType: 'User',
      targetId: targetUser.id,
      targetTitle: targetUser.name,
      department: next.department || targetUser.department,
      details: changes.join('; '),
    });
  }
}

export const DEPARTMENT_META = {
  Festival: {
    label: 'Festival / Holiday',
    shortLabel: 'Festivals',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    pillActive: 'bg-emerald-600 text-white border-emerald-600',
    eventChip:
      'bg-emerald-50/95 hover:bg-emerald-100/90 text-emerald-950 border border-emerald-200/70 border-l-[3px] border-l-emerald-500',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-500',
    strip: 'bg-emerald-500',
  },
  Media: {
    label: 'Media',
    shortLabel: 'Media',
    badge: 'bg-rose-50 text-rose-700 border-rose-200/80',
    pillActive: 'bg-rose-600 text-white border-rose-600',
    eventChip:
      'bg-rose-50/95 hover:bg-rose-100/90 text-rose-950 border border-rose-200/70 border-l-[3px] border-l-rose-500',
    dot: 'bg-rose-500',
    bar: 'bg-rose-500',
    strip: 'bg-rose-500',
  },
  Operations: {
    label: 'Operations (Tech)',
    shortLabel: 'Operations',
    badge: 'bg-sky-50 text-sky-700 border-sky-200/80',
    pillActive: 'bg-sky-600 text-white border-sky-600',
    eventChip:
      'bg-sky-50/95 hover:bg-sky-100/90 text-sky-950 border border-sky-200/70 border-l-[3px] border-l-sky-500',
    dot: 'bg-sky-500',
    bar: 'bg-sky-500',
    strip: 'bg-sky-500',
  },
  'Core Council': {
    label: 'Core Council',
    shortLabel: 'Core Council',
    badge: 'bg-amber-50 text-amber-800 border-amber-200/80',
    pillActive: 'bg-amber-500 text-white border-amber-500',
    eventChip:
      'bg-amber-50/95 hover:bg-amber-100/90 text-amber-950 border border-amber-200/70 border-l-[3px] border-l-amber-500',
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
    strip: 'bg-amber-500',
  },
};

export const ROLE_LABELS = {
  gs_control: 'GS Control',
  core_council: 'Core Council',
  media: 'Media Team',
  operations: 'Operations (Tech)',
};

export function hasGSControlAccess(user) {
  if (!user) return false;
  return user.role === 'gs_control' || user.role === 'core_council' || Boolean(user.gsControl);
}

export function canUserEditCalendar(user) {
  if (!user) return false;
  return isCalendarEditorEmail(user.email || user.username);
}

export function canUserEditDepartment(user, _department) {
  return canUserEditCalendar(user);
}

export function getAllowedCreateDepartments(user) {
  if (!canUserEditCalendar(user)) return [];
  return ['Media', 'Operations', 'Core Council'];
}
