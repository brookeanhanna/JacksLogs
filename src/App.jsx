import { useState, useMemo, useEffect } from 'react';
import {
  PlusCircle,
  TrendingUp,
  ClipboardList,
  CheckCircle2,
  Scale,
  Thermometer,
  LogOut,
  Trash2,
  Pencil,
  Ruler,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Users,
  Sparkles,
  Menu,
  X,
  Settings,
  Home,
  RotateCcw,
  Archive,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  updatePassword,
  verifyBeforeUpdateEmail,
  deleteUser,
  signOut,
} from 'firebase/auth';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  where,
  getDocs,
  updateDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { auth, googleProvider, db } from './firebase';

function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateJoinCode(name) {
  const prefix =
    (name || 'CAT')
      .replace(/[^a-zA-Z]/g, '')
      .toUpperCase()
      .slice(0, 4) || 'CAT';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

function toLbs(log) {
  if (log.weightLbs != null) return log.weightLbs;
  if (log.weight == null) return null;
  if (log.unit === 'kg') return +(log.weight * 2.20462).toFixed(2);
  if (log.unit === 'g') return +(log.weight / 453.592).toFixed(2);
  return +Number(log.weight).toFixed(2);
}

function toCm(value, unit) {
  const num = parseFloat(value);
  if (isNaN(num)) return null;
  if (unit === 'in') return +(num * 2.54).toFixed(1);
  return +num.toFixed(1);
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Navigation & menu state
  const [menuOpen, setMenuOpen] = useState(false);
  const [view, setView] = useState('dashboard'); // 'dashboard' | 'settings'

  // Email/Password auth state
  const [authMode, setAuthMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState('');

  // Multi-cat state
  const [cats, setCats] = useState([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const [activeCatId, setActiveCatId] = useState(
    () => localStorage.getItem('jackslogs_activeCatId') || ''
  );
  const [copiedCode, setCopiedCode] = useState(false);

  // Setup / onboarding form state
  const [newCatName, setNewCatName] = useState('');
  const [newCatStartDate, setNewCatStartDate] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [setupBusy, setSetupBusy] = useState(false);

  // Settings form state
  const [editCatName, setEditCatName] = useState('');
  const [editCatStartDate, setEditCatStartDate] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsBusy, setSettingsBusy] = useState(false);

  // Archive / Restart Treatment state
  const [archives, setArchives] = useState([]);
  const [showRestartModal, setShowRestartModal] = useState(false);
  const [restartStartDate, setRestartStartDate] = useState(getLocalDateStr());
  const [showArchives, setShowArchives] = useState(false);

  // Logs state
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [error, setError] = useState('');

  // Date navigation state
  const todayStr = getLocalDateStr();
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Quick Log form state
  const [weight, setWeight] = useState('');
  const [medGiven, setMedGiven] = useState(false);
  const [dose, setDose] = useState('');
  const [temp, setTemp] = useState('');
  const [breathsPerMin, setBreathsPerMin] = useState('');
  const [tummy, setTummy] = useState('');
  const [tummyUnit, setTummyUnit] = useState('cm');
  const [appetite, setAppetite] = useState(4);
  const [energy, setEnergy] = useState(4);
  const [notes, setNotes] = useState('');
  const [editingLogId, setEditingLogId] = useState(null);
  const [editingLogDate, setEditingLogDate] = useState('');

  const activeCat = useMemo(() => {
    if (!cats.length) return null;
    return cats.find((c) => c.id === activeCatId) || cats[0];
  }, [cats, activeCatId]);

  useEffect(() => {
    if (activeCat?.id) {
      localStorage.setItem('jackslogs_activeCatId', activeCat.id);
      setEditCatName(activeCat.name || '');
      setEditCatStartDate(activeCat.startDate || '');
    }
  }, [activeCat]);

  useEffect(() => {
    if (user) {
      setEditDisplayName(user.displayName || '');
      setNewEmail(user.email || '');
    }
  }, [user]);

  const shiftDate = (days) => {
    const d = new Date(`${selectedDate}T00:00:00`);
    d.setDate(d.getDate() + days);
    setSelectedDate(getLocalDateStr(d));
  };

  const rawTreatmentDay = useMemo(() => {
    if (!activeCat?.startDate) return null;
    const start = new Date(`${activeCat.startDate}T00:00:00`);
    const current = new Date(`${selectedDate}T00:00:00`);
    return Math.floor((current - start) / (1000 * 60 * 60 * 24)) + 1;
  }, [selectedDate, activeCat]);

  const isBeforeTreatment = rawTreatmentDay !== null && rawTreatmentDay < 1;
  const daysUntilStart = isBeforeTreatment ? Math.abs(rawTreatmentDay - 1) : 0;

  // Listen for auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Listen for cats where the signed-in user is a member
  useEffect(() => {
    if (!user) {
      setCats([]);
      setCatsLoading(false);
      return;
    }

    setCatsLoading(true);
    setError('');
    const q = query(
      collection(db, 'cats'),
      where('memberUids', 'array-contains', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setCats(fetched);
        setCatsLoading(false);
      },
      (err) => {
        console.error('Firestore cats error:', err);
        setError(
          'Could not load cat profiles. Make sure your Firestore Rules are updated for the cats collection.'
        );
        setCatsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Listen for real-time logs for the active cat (only when membership is confirmed)
  useEffect(() => {
    if (
      !user ||
      !activeCat?.id ||
      !Array.isArray(activeCat.memberUids) ||
      !activeCat.memberUids.includes(user.uid)
    ) {
      setLogs([]);
      setLogsLoading(false);
      return;
    }

    setLogsLoading(true);
    setError('');
    const q = query(
      collection(db, 'cats', activeCat.id, 'logs'),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setLogs(fetched);
        setLogsLoading(false);
      },
      (err) => {
        console.error('Firestore logs error:', err);
        setError('Could not load logs. Check your Firestore Rules.');
        setLogsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, activeCat?.id, activeCat?.memberUids]);

  // Listen for read-only archives for the active cat
  useEffect(() => {
    if (
      !user ||
      !activeCat?.id ||
      !Array.isArray(activeCat.memberUids) ||
      !activeCat.memberUids.includes(user.uid)
    ) {
      setArchives([]);
      return;
    }

    const q = query(
      collection(db, 'cats', activeCat.id, 'archives'),
      orderBy('archivedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setArchives(fetched);
    });

    return () => unsubscribe();
  }, [user, activeCat?.id, activeCat?.memberUids]);

  const handleSignIn = async () => {
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign-in error:', err);
      setError('Sign-in failed. Please try again.');
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setError('');
    setAuthBusy(true);

    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
          setUser({ ...cred.user, displayName: displayName.trim() });
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      setEmail('');
      setPassword('');
      setDisplayName('');
    } catch (err) {
      console.error('Email auth error:', err);
      if (err.code === 'auth/email-already-in-use') {
        setError('An account with that email already exists. Try signing in instead.');
      } else if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/wrong-password'
      ) {
        setError('Incorrect email or password.');
      } else if (err.code === 'auth/weak-password') {
        setError('Password should be at least 6 characters.');
      } else {
        setError('Authentication failed. Please check your email and password.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setResetMsg('');

    if (!email.trim()) {
      setError('Please enter your email address above first.');
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetMsg('Password reset email sent! Check your inbox (and spam folder).');
    } catch (err) {
      console.error('Reset password error:', err);
      if (err.code === 'auth/user-not-found') {
        setError('No account found with that email address.');
      } else if (err.code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else {
        setError('Could not send reset email. Please try again.');
      }
    }
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    setView('dashboard');
    setShowArchives(false);
    localStorage.removeItem('jackslogs_activeCatId');
    setActiveCatId('');
    await signOut(auth);
  };

  const handleCreateCat = async (e) => {
    e.preventDefault();
    const trimmedName = newCatName.trim();
    if (!trimmedName || !newCatStartDate) return;

    setSetupBusy(true);
    setError('');
    try {
      const joinCode = generateJoinCode(trimmedName);
      const docRef = await addDoc(collection(db, 'cats'), {
        name: trimmedName,
        startDate: newCatStartDate,
        joinCode,
        memberUids: [user.uid],
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setActiveCatId(docRef.id);
      setNewCatName('');
      setNewCatStartDate('');
    } catch (err) {
      console.error('Error creating cat:', err);
      setError('Could not create cat profile. Check your Firestore Rules.');
    } finally {
      setSetupBusy(false);
    }
  };

  const handleJoinCat = async (e) => {
    e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (!code) return;

    setSetupBusy(true);
    setError('');
    try {
      const q = query(collection(db, 'cats'), where('joinCode', '==', code));
      const snap = await getDocs(q);

      if (snap.empty) {
        setError(`No cat profile found with join code "${code}".`);
        setSetupBusy(false);
        return;
      }

      const catDoc = snap.docs[0];
      await updateDoc(doc(db, 'cats', catDoc.id), {
        memberUids: arrayUnion(user.uid),
      });
      setActiveCatId(catDoc.id);
      setJoinCodeInput('');
    } catch (err) {
      console.error('Error joining cat:', err);
      setError('Could not join cat profile. Check the code and Firestore Rules.');
    } finally {
      setSetupBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activeCat?.joinCode) return;
    try {
      await navigator.clipboard.writeText(activeCat.joinCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  // Settings Handlers
  const handleUpdateCat = async (e) => {
    e.preventDefault();
    if (!activeCat?.id || !editCatName.trim() || !editCatStartDate) return;
    setSettingsBusy(true);
    setError('');
    setSettingsMsg('');
    try {
      await updateDoc(doc(db, 'cats', activeCat.id), {
        name: editCatName.trim(),
        startDate: editCatStartDate,
      });
      setSettingsMsg('Cat profile updated!');
    } catch (err) {
      console.error('Update cat error:', err);
      setError('Could not update cat profile.');
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleRestartTreatment = async () => {
    if (!activeCat?.id) return;
    setSettingsBusy(true);
    setError('');
    setSettingsMsg('');

    try {
      // 1. Save current logs as a read-only archive (if there are any logs)
      if (logs.length > 0) {
        const cleanLogs = logs.map(({ createdAt, ...rest }) => rest);
        await addDoc(collection(db, 'cats', activeCat.id, 'archives'), {
          startDate: activeCat.startDate,
          endDate: getLocalDateStr(),
          catName: activeCat.name,
          logCount: cleanLogs.length,
          logs: cleanLogs,
          archivedAt: serverTimestamp(),
        });

        // 2. Delete the active logs in a batch
        const batch = writeBatch(db);
        logs.forEach((l) => {
          batch.delete(doc(db, 'cats', activeCat.id, 'logs', l.id));
        });
        await batch.commit();
      }

      // 3. Reset the cat's treatment Day 1 date
      const newStart = restartStartDate || getLocalDateStr();
      await updateDoc(doc(db, 'cats', activeCat.id), {
        startDate: newStart,
      });

      setSelectedDate(newStart);
      setShowRestartModal(false);
      setSettingsMsg('Treatment restarted! Previous logs have been archived.');
    } catch (err) {
      console.error('Restart treatment error:', err);
      setError(
        'Could not restart treatment. Make sure your Firestore Rules include archives.'
      );
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleUpdateAccount = async (e) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSettingsBusy(true);
    setError('');
    setSettingsMsg('');
    const updates = [];

    try {
      if (
        editDisplayName.trim() &&
        editDisplayName.trim() !== (auth.currentUser.displayName || '')
      ) {
        await updateProfile(auth.currentUser, {
          displayName: editDisplayName.trim(),
        });
        setUser({ ...auth.currentUser, displayName: editDisplayName.trim() });
        updates.push('name');
      }

      if (newEmail.trim() && newEmail.trim() !== auth.currentUser.email) {
        await verifyBeforeUpdateEmail(auth.currentUser, newEmail.trim());
        updates.push('email (verification link sent)');
      }

      if (newPassword) {
        await updatePassword(auth.currentUser, newPassword);
        setNewPassword('');
        updates.push('password');
      }

      setSettingsMsg(
        updates.length
          ? `Updated: ${updates.join(', ')}.`
          : 'No account changes to save.'
      );
    } catch (err) {
      console.error('Update account error:', err);
      if (err.code === 'auth/requires-recent-login') {
        setError(
          'For security, please sign out and sign back in before changing your email or password.'
        );
      } else if (err.code === 'auth/weak-password') {
        setError('New password must be at least 6 characters.');
      } else {
        setError('Could not update account details.');
      }
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (
      !window.confirm(
        'Are you sure you want to permanently delete your account? This cannot be undone.'
      )
    ) {
      return;
    }

    setSettingsBusy(true);
    setError('');
    try {
      const current = auth.currentUser;
      if (activeCat?.id && current) {
        await updateDoc(doc(db, 'cats', activeCat.id), {
          memberUids: arrayRemove(current.uid),
        });
      }
      if (current) {
        await deleteUser(current);
      }

      // Reset everything immediately so they land cleanly on the Sign-In page
      localStorage.removeItem('jackslogs_activeCatId');
      setActiveCatId('');
      setCats([]);
      setLogs([]);
      setArchives([]);
      setShowArchives(false);
      setMenuOpen(false);
      setView('dashboard');
      setAuthMode('signin');
      setUser(null);
    } catch (err) {
      console.error('Delete account error:', err);
      if (err.code === 'auth/requires-recent-login') {
        setError(
          'For security, please sign out and sign back in before deleting your account.'
        );
      } else {
        setError('Could not delete account. Please try again.');
      }
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleStartEdit = (log) => {
    setEditingLogId(log.id);
    setEditingLogDate(log.date);
    setWeight(log.weight != null ? String(log.weight) : '');
    setTemp(log.temp || '');
    setBreathsPerMin(log.breathsPerMin != null ? String(log.breathsPerMin) : '');
    setTummy(log.tummy != null ? String(log.tummy) : '');
    setTummyUnit(log.tummyUnit || 'cm');
    setMedGiven(Boolean(log.medGiven));
    setDose(log.dose || '');
    setAppetite(log.appetite ?? 4);
    setEnergy(log.energy ?? 4);
    setNotes(log.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingLogId(null);
    setEditingLogDate('');
    setWeight('');
    setMedGiven(false);
    setDose('');
    setTemp('');
    setBreathsPerMin('');
    setTummy('');
    setAppetite(4);
    setEnergy(4);
    setNotes('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeCat?.id) return;
    if (!weight && !tummy && !breathsPerMin && !medGiven && !notes.trim()) return;
    setError('');

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const entryIso = editingLogId
      ? editingLogDate
      : `${selectedDate}T${hh}:${mm}:${ss}`;

    const parsedWeight = weight ? parseFloat(parseFloat(weight).toFixed(2)) : null;

    const newLog = {
      date: entryIso,
      weight: parsedWeight,
      unit: 'lbs',
      weightLbs: parsedWeight,
      medGiven,
      dose: dose.trim(),
      temp: temp.trim(),
      breathsPerMin: breathsPerMin ? parseInt(breathsPerMin, 10) : null,
      appetite,
      energy,
      notes: notes.trim(),
      loggedBy: user?.displayName?.split(' ')[0] || user?.email || 'Unknown',
      createdByEmail: user?.email || '',
      tummy: tummy ? parseFloat(tummy) : null,
      tummyUnit,
      tummyCm: tummy ? toCm(tummy, tummyUnit) : null,
    };

    try {
      if (editingLogId) {
        await updateDoc(doc(db, 'cats', activeCat.id, 'logs', editingLogId), {
          ...newLog,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'cats', activeCat.id, 'logs'), {
          ...newLog,
          createdAt: serverTimestamp(),
        });
      }
      handleCancelEdit();
    } catch (err) {
      console.error('Error saving log:', err);
      setError('Failed to save entry. Check your connection or Firestore rules.');
    }
  };

  const handleDelete = async (id) => {
    if (!activeCat?.id) return;
    if (!window.confirm('Delete this log entry?')) return;
    try {
      await deleteDoc(doc(db, 'cats', activeCat.id, 'logs', id));
    } catch (err) {
      console.error('Error deleting log:', err);
      setError('Failed to delete entry.');
    }
  };

  const chartData = useMemo(() => {
    return [...logs]
      .filter((l) => toLbs(l) !== null)
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .map((l) => ({
        date: new Date(l.date).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        weightLbs: toLbs(l),
      }));
  }, [logs]);

  const latestWeight = useMemo(() => {
    const found = logs.find((l) => toLbs(l) !== null);
    return found ? `${toLbs(found)} lbs` : '—';
  }, [logs]);

  const tummyChartData = useMemo(() => {
    return [...logs]
      .filter((l) => l.tummyCm != null)
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .map((l) => ({
        date: new Date(l.date).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        tummyCm: l.tummyCm,
      }));
  }, [logs]);

  const latestTummy = useMemo(() => {
    const found = logs.find((l) => l.tummy != null);
    return found ? `${found.tummy} ${found.tummyUnit || 'cm'}` : '—';
  }, [logs]);

  const breathsChartData = useMemo(() => {
    return [...logs]
      .filter((l) => l.breathsPerMin != null)
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .map((l) => ({
        date: new Date(l.date).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        breathsPerMin: l.breathsPerMin,
      }));
  }, [logs]);

  const latestBreaths = useMemo(() => {
    const found = logs.find((l) => l.breathsPerMin != null);
    return found ? `${found.breathsPerMin} bpm` : '—';
  }, [logs]);

  if (authLoading || (user && catsLoading)) {
    return (
      <div className="app-container">
        <div className="card" style={{ textAlign: 'center', marginTop: 40 }}>
          <p style={{ fontWeight: 700 }}>Loading JacksLogs...</p>
        </div>
      </div>
    );
  }

  // Sign-In Screen (Email/Password + Google)
  if (!user) {
    return (
      <div className="app-container">
        <div className="card login-card">
          <img src="/pwa-192x192.png" alt="JacksLogs" className="login-icon" />
          <h1>JacksLogs</h1>
          <p className="login-subtitle">
            {authMode === 'signup'
              ? "Create an account to track your cat's FIP recovery updates."
              : "Sign in to track your cat's FIP recovery updates."}
          </p>

          {error && <div className="error-banner">{error}</div>}
          {resetMsg && (
            <div
              style={{
                background: '#e3f0ec',
                border: '2px solid #619B8A',
                color: '#233D4D',
                padding: '10px 14px',
                borderRadius: 12,
                fontSize: '0.85rem',
                fontWeight: 700,
                marginBottom: 14,
                textAlign: 'left',
              }}
            >
              {resetMsg}
            </div>
          )}

          <form
            onSubmit={handleEmailAuth}
            style={{ textAlign: 'left', marginBottom: 14 }}
          >
            {authMode === 'signup' && (
              <div className="form-group">
                <label htmlFor="auth-name">First Name</label>
                <input
                  id="auth-name"
                  type="text"
                  placeholder="e.g., Brooke"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
              {authMode === 'signin' && (
                <div style={{ textAlign: 'right', marginTop: 6 }}>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#619B8A',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </div>

            <button type="submit" className="btn-primary" disabled={authBusy}>
              {authBusy
                ? 'Please wait...'
                : authMode === 'signup'
                ? 'Create Account'
                : 'Sign In'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setError('');
              setResetMsg('');
              setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
            }}
            style={{
              background: 'none',
              border: 'none',
              color: '#619B8A',
              fontWeight: 800,
              fontSize: '0.88rem',
              cursor: 'pointer',
              marginBottom: 16,
            }}
          >
            {authMode === 'signin'
              ? 'Need an account? Sign up'
              : 'Already have an account? Sign in'}
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              margin: '4px 0 14px',
              color: '#5c707d',
              fontSize: '0.8rem',
              fontWeight: 700,
            }}
          >
            <span style={{ flex: 1, height: 1, background: '#eadcc0' }} />
            OR
            <span style={{ flex: 1, height: 1, background: '#eadcc0' }} />
          </div>

          <button
            type="button"
            onClick={handleSignIn}
            className="btn-primary"
            style={{
              backgroundColor: '#233D4D',
              boxShadow: '0 4px 0 #162833',
            }}
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  // Onboarding: Create or Join a Cat Profile
  if (!activeCat) {
    return (
      <div className="app-container">
        <header className="app-header">
          <div className="brand">
            <img src="/pwa-192x192.png" alt="JacksLogs" className="brand-icon" />
            <div>
              <h1>JacksLogs</h1>
              <p>Hi, {user.displayName?.split(' ')[0] || 'there'}!</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="icon-btn"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={18} />
          </button>
        </header>

        {error && <div className="error-banner">{error}</div>}

        <section className="card">
          <h2 className="card-title">
            <PlusCircle size={20} color="#FE7F2D" />
            Create a Cat Profile
          </h2>
          <form onSubmit={handleCreateCat}>
            <div className="form-group">
              <label htmlFor="cat-name">Cat's Name</label>
              <input
                id="cat-name"
                type="text"
                placeholder="e.g., Jack"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="cat-start">Treatment Day 1 Date</label>
              <input
                id="cat-start"
                type="date"
                value={newCatStartDate}
                onChange={(e) => setNewCatStartDate(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn-primary" disabled={setupBusy}>
              {setupBusy ? 'Creating...' : 'Start Tracking'}
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="card-title">
            <Users size={20} color="#619B8A" />
            Join with a Code
          </h2>
          <p className="empty-state" style={{ paddingTop: 0, textAlign: 'left' }}>
            Already sharing a cat with a partner or caregiver? Enter their join code below.
          </p>
          <form onSubmit={handleJoinCat}>
            <div className="form-group">
              <label htmlFor="join-code">Join Code</label>
              <input
                id="join-code"
                type="text"
                placeholder="e.g., JACK-4829"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="btn-primary"
              style={{ backgroundColor: '#619B8A', boxShadow: '0 4px 0 #467366' }}
              disabled={setupBusy}
            >
              {setupBusy ? 'Joining...' : 'Join Cat Profile'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Header with Hamburger Menu */}
      <header className="app-header" style={{ position: 'relative' }}>
        <div className="brand">
          <img src="/pwa-192x192.png" alt="JacksLogs" className="brand-icon" />
          <div>
            <h1>{activeCat.name}'s Logs</h1>
            <p>Hi, {user.displayName?.split(' ')[0] || 'there'}!</p>
          </div>
        </div>

        <div className="header-right">
          <div className="header-actions">
            <div className="header-day-stepper">
              <button
                type="button"
                className="header-arrow-btn"
                onClick={() => shiftDate(-1)}
                aria-label="Previous day"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="day-badge">
                {isBeforeTreatment
                  ? 'Pre-Treatment'
                  : `Day ${rawTreatmentDay ?? 1} / 84`}
              </div>
              <button
                type="button"
                className="header-arrow-btn"
                onClick={() => shiftDate(1)}
                aria-label="Next day"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="icon-btn"
              title="Menu"
              aria-label="Toggle menu"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>

          <div className="header-date-row">
            <input
              type="date"
              className="header-date-input"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            />
            {selectedDate !== todayStr && (
              <button
                type="button"
                className="header-today-btn"
                onClick={() => setSelectedDate(todayStr)}
              >
                Today
              </button>
            )}
            <button
              type="button"
              className="header-today-btn"
              style={{
                background: 'rgba(255,255,255,0.14)',
                color: '#fffaf0',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
              onClick={handleCopyCode}
              title="Copy join code to share with a co-caregiver"
            >
              {copiedCode ? <Check size={12} /> : <Copy size={12} />}
              {copiedCode ? 'Copied!' : activeCat.joinCode}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              marginTop: 42,
              background: '#fffaf0',
              color: '#233D4D',
              border: '2px solid #233D4D',
              borderRadius: 14,
              padding: 6,
              minWidth: 165,
              boxShadow: '0 8px 20px rgba(0,0,0,0.2)',
              zIndex: 50,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setView('dashboard');
                setSettingsMsg('');
                setError('');
                setShowArchives(false);
                setMenuOpen(false);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 12px',
                border: 'none',
                borderRadius: 10,
                background: view === 'dashboard' ? '#fde8d8' : 'transparent',
                color: '#233D4D',
                fontWeight: 700,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <Home size={16} /> Dashboard
            </button>
            <button
              type="button"
              onClick={() => {
                setView('settings');
                setSettingsMsg('');
                setError('');
                setMenuOpen(false);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 12px',
                border: 'none',
                borderRadius: 10,
                background: view === 'settings' ? '#fde8d8' : 'transparent',
                color: '#233D4D',
                fontWeight: 700,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <Settings size={16} /> Settings
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '9px 12px',
                border: 'none',
                borderRadius: 10,
                background: 'transparent',
                color: '#9b2c2c',
                fontWeight: 700,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <LogOut size={16} /> Sign Out
            </button>
          </div>
        )}
      </header>

      {error && <div className="error-banner">{error}</div>}
      {settingsMsg && (
        <div
          style={{
            background: '#e3f0ec',
            border: '2px solid #619B8A',
            color: '#233D4D',
            padding: '10px 14px',
            borderRadius: 12,
            fontSize: '0.85rem',
            fontWeight: 700,
            marginBottom: 14,
          }}
        >
          {settingsMsg}
        </div>
      )}

      {/* Settings Page */}
      {view === 'settings' ? (
        <>
          <button
            type="button"
            onClick={() => {
              setView('dashboard');
              setSettingsMsg('');
              setError('');
              setShowArchives(false);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'none',
              border: 'none',
              color: '#233D4D',
              fontWeight: 800,
              fontSize: '0.95rem',
              cursor: 'pointer',
              padding: '4px 0',
              marginBottom: 12,
            }}
          >
            <ChevronLeft size={18} /> Back to Dashboard
          </button>

          <section className="card">
            <h2 className="card-title">
              <Settings size={20} color="#FE7F2D" />
              Cat Profile
            </h2>
            <form onSubmit={handleUpdateCat}>
              <div className="form-group">
                <label htmlFor="edit-cat-name">Cat's Name</label>
                <input
                  id="edit-cat-name"
                  type="text"
                  value={editCatName}
                  onChange={(e) => setEditCatName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-cat-start">Treatment Day 1 Date</label>
                <input
                  id="edit-cat-start"
                  type="date"
                  value={editCatStartDate}
                  onChange={(e) => setEditCatStartDate(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-primary" disabled={settingsBusy}>
                {settingsBusy ? 'Saving...' : 'Save Cat Profile'}
              </button>
            </form>
          </section>

          <section className="card">
            <h2 className="card-title">
              <RotateCcw size={20} color="#FE7F2D" />
              Treatment Cycle
            </h2>
            <p className="empty-state" style={{ paddingTop: 0, textAlign: 'left' }}>
              Need to start a new 84-day round? Restarting archives your current logs as read-only and resets Day 1.
            </p>
            <button
              type="button"
              className="btn-primary"
              style={{ backgroundColor: '#233D4D', boxShadow: '0 4px 0 #162833' }}
              onClick={() => {
                setRestartStartDate(getLocalDateStr());
                setShowRestartModal(true);
              }}
            >
              <RotateCcw size={16} /> Restart Treatment
            </button>

            {archives.length > 0 && (
              <button
                type="button"
                onClick={() => setShowArchives((prev) => !prev)}
                style={{
                  width: '100%',
                  marginTop: 10,
                  padding: '11px 16px',
                  borderRadius: 14,
                  border: '2px solid #619B8A',
                  background: '#e3f0ec',
                  color: '#233D4D',
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Archive size={16} />
                {showArchives
                  ? 'Hide Archived Data'
                  : `View Archived Data (${archives.length})`}
              </button>
            )}

            {showArchives && archives.length > 0 && (
              <div
                style={{
                  marginTop: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                {archives.map((arch) => (
                  <div
                    key={arch.id}
                    style={{
                      border: '2px solid #eadcc0',
                      borderRadius: 14,
                      padding: 12,
                      background: '#fffdf8',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        color: '#233D4D',
                        marginBottom: 8,
                      }}
                    >
                      <span>
                        {arch.startDate} → {arch.endDate}
                      </span>
                      <span style={{ color: '#5c707d' }}>
                        {arch.logCount} {arch.logCount === 1 ? 'log' : 'logs'} (read-only)
                      </span>
                    </div>
                    <div className="log-list">
                      {(arch.logs || []).map((log, idx) => (
                        <article
                          key={log.id || idx}
                          className="log-item"
                          style={{ borderLeftColor: '#a0aab2' }}
                        >
                          <div className="log-header">
                            <span>
                              {log.date?.includes('T')
                                ? new Date(log.date).toLocaleString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                  })
                                : new Date(`${log.date}T12:00:00`).toLocaleDateString(
                                    undefined,
                                    {
                                      month: 'short',
                                      day: 'numeric',
                                    }
                                  )}
                            </span>
                            <span>by {log.loggedBy}</span>
                          </div>
                          <div className="log-badges">
                            {toLbs(log) !== null && (
                              <span className="badge badge-weight">
                                {toLbs(log)} lbs
                              </span>
                            )}
                            {log.tummy != null && (
                              <span className="badge badge-tummy">
                                Tummy: {log.tummy} {log.tummyUnit || 'cm'}
                              </span>
                            )}
                            {log.breathsPerMin != null && (
                              <span className="badge badge-temp">
                                {log.breathsPerMin} breaths/min
                              </span>
                            )}
                            {log.medGiven && (
                              <span className="badge badge-med">
                                Med Given{log.dose ? `: ${log.dose}` : ''}
                              </span>
                            )}
                            {log.temp && (
                              <span className="badge badge-temp">{log.temp}°F</span>
                            )}
                            <span className="badge badge-score">
                              Appetite: {log.appetite}/5
                            </span>
                            <span className="badge badge-score">
                              Energy: {log.energy}/5
                            </span>
                          </div>
                          {log.notes && <p className="log-notes">{log.notes}</p>}
                        </article>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="card-title">
              <Users size={20} color="#619B8A" />
              Account Settings
            </h2>
            <form onSubmit={handleUpdateAccount}>
              <div className="form-group">
                <label htmlFor="edit-display-name">Display Name</label>
                <input
                  id="edit-display-name"
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-email">Email</label>
                <input
                  id="edit-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-password">
                  New Password (leave blank to keep)
                </label>
                <input
                  id="edit-password"
                  type="password"
                  placeholder="••••••••"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn-primary"
                style={{ backgroundColor: '#619B8A', boxShadow: '0 4px 0 #467366' }}
                disabled={settingsBusy}
              >
                {settingsBusy ? 'Updating...' : 'Update Account'}
              </button>
            </form>
          </section>

          <section className="card" style={{ borderColor: '#f5b4b4' }}>
            <h2 className="card-title" style={{ color: '#9b2c2c' }}>
              <Trash2 size={20} color="#9b2c2c" />
              Danger Zone
            </h2>
            <p className="empty-state" style={{ paddingTop: 0, textAlign: 'left' }}>
              Permanently delete your account and remove you from {activeCat.name}'s profile.
            </p>
            <button
              type="button"
              onClick={handleDeleteAccount}
              disabled={settingsBusy}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 14,
                border: '2px solid #d94e4e',
                background: '#fde8e8',
                color: '#9b2c2c',
                fontWeight: 800,
                fontSize: '0.95rem',
                cursor: 'pointer',
              }}
            >
              Delete Account
            </button>
          </section>
        </>
      ) : isBeforeTreatment ? (
        /* Pre-Treatment Screen */
        <section className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <Sparkles size={40} color="#FCCA46" style={{ marginBottom: 12 }} />
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 8 }}>
            Healthy kitty loading...
          </h2>
          <p className="empty-state" style={{ padding: 0, marginBottom: 16 }}>
            {activeCat.name}'s Day 1 starts on{' '}
            <strong>
              {new Date(`${activeCat.startDate}T00:00:00`).toLocaleDateString(
                undefined,
                { month: 'long', day: 'numeric', year: 'numeric' }
              )}
            </strong>{' '}
            ({daysUntilStart} {daysUntilStart === 1 ? 'day' : 'days'} from the selected date).
          </p>
          <button
            type="button"
            className="btn-primary"
            style={{ backgroundColor: '#619B8A', boxShadow: '0 4px 0 #467366' }}
            onClick={() => setSelectedDate(activeCat.startDate)}
          >
            Jump to Day 1
          </button>
        </section>
      ) : (
        <>
          {/* Quick Stats */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Latest Weight</div>
              <div className="stat-value">{latestWeight}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Latest Tummy</div>
              <div className="stat-value seagrass">{latestTummy}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Latest Breaths</div>
              <div className="stat-value">{latestBreaths}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Total Logs</div>
              <div className="stat-value seagrass">{logs.length}</div>
            </div>
            <div
              className="stat-card"
              style={{
                gridColumn: '1 / -1',
                width: '100%',
                maxWidth: 260,
                margin: '0 auto',
              }}
            >
              <div className="stat-label">
                {selectedDate === todayStr ? "Today's Med" : 'Day Med'}
              </div>
              <div className="stat-value olive">
                {logs.some(
                  (l) => l.medGiven && l.date?.slice(0, 10) === selectedDate
                )
                  ? 'Given'
                  : 'Pending'}
              </div>
            </div>
          </div>

          {/* Quick Log Form */}
          <section className="card">
            <h2 className="card-title">
              {editingLogId ? (
                <>
                  <Pencil size={20} color="#FE7F2D" />
                  Edit Log
                </>
              ) : (
                <>
                  <PlusCircle size={20} color="#FE7F2D" />
                  Quick Log
                </>
              )}
            </h2>
            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="weight">Weight (lbs)</label>
                  <input
                    id="weight"
                    type="number"
                    step="0.01"
                    placeholder="e.g., 4.25"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="temp">Temp (°F, optional)</label>
                  <input
                    id="temp"
                    type="number"
                    step="0.1"
                    placeholder="101.2"
                    value={temp}
                    onChange={(e) => setTemp(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="breaths">Breaths / Min (optional)</label>
                  <input
                    id="breaths"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g., 24"
                    value={breathsPerMin}
                    onChange={(e) => setBreathsPerMin(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="tummy">Tummy Diameter (optional)</label>
                  <div className="weight-row">
                    <input
                      id="tummy"
                      type="number"
                      step="0.1"
                      placeholder="e.g., 22.5"
                      value={tummy}
                      onChange={(e) => setTummy(e.target.value)}
                    />
                    <select
                      value={tummyUnit}
                      onChange={(e) => setTummyUnit(e.target.value)}
                    >
                      <option value="cm">cm</option>
                      <option value="in">in</option>
                    </select>
                  </div>
                </div>

                <div className="form-group full">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={medGiven}
                      onChange={(e) => setMedGiven(e.target.checked)}
                    />
                    <CheckCircle2 size={18} color="#619B8A" />
                    Medication given
                  </label>
                </div>

                {medGiven && (
                  <div className="form-group full">
                    <label htmlFor="dose">Dose / Amount</label>
                    <input
                      id="dose"
                      type="text"
                      placeholder="e.g., 0.6 mL or 1 pill"
                      value={dose}
                      onChange={(e) => setDose(e.target.value)}
                    />
                  </div>
                )}

                <div className="form-group">
                  <label>Appetite (1–5)</label>
                  <div className="rating-row">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`rating-btn ${appetite === n ? 'active' : ''}`}
                        onClick={() => setAppetite(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label>Energy (1–5)</label>
                  <div className="rating-row">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`rating-btn ${energy === n ? 'active' : ''}`}
                        onClick={() => setEnergy(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group full">
                  <label htmlFor="notes">Notes / Symptoms</label>
                  <textarea
                    id="notes"
                    placeholder="Eye discharge, sneezing, litter box, behavior..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                {editingLogId && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    style={{
                      flex: 1,
                      padding: '12px 16px',
                      borderRadius: 14,
                      border: '2px solid #eadcc0',
                      background: '#fffdf8',
                      color: '#233D4D',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                )}
                <button type="submit" className="btn-primary" style={{ flex: 2 }}>
                  {editingLogId ? <Check size={18} /> : <PlusCircle size={18} />}
                  {editingLogId ? 'Save Changes' : 'Save Entry'}
                </button>
              </div>
            </form>
          </section>

          {/* Weight Trend Chart */}
          <section className="card">
            <h2 className="card-title">
              <TrendingUp size={20} color="#619B8A" />
              Weight Trend (lbs)
            </h2>
            {chartData.length === 0 ? (
              <p className="empty-state">
                Log a weight entry to see {activeCat.name}'s chart!
              </p>
            ) : (
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eadcc0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#233D4D', fontSize: 12, fontWeight: 700 }}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fill: '#233D4D', fontSize: 12, fontWeight: 700 }}
                      width={42}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '2px solid #233D4D',
                        backgroundColor: '#fffaf0',
                        fontWeight: 700,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="weightLbs"
                      name="Weight (lbs)"
                      stroke="#FE7F2D"
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#FCCA46', stroke: '#233D4D', strokeWidth: 2 }}
                      activeDot={{ r: 7, fill: '#FE7F2D' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Tummy Trend Chart */}
          <section className="card">
            <h2 className="card-title">
              <Ruler size={20} color="#619B8A" />
              Tummy Trend (cm)
            </h2>
            {tummyChartData.length === 0 ? (
              <p className="empty-state">
                Log a tummy measurement to see {activeCat.name}'s chart!
              </p>
            ) : (
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={tummyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eadcc0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#233D4D', fontSize: 12, fontWeight: 700 }}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fill: '#233D4D', fontSize: 12, fontWeight: 700 }}
                      width={42}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '2px solid #233D4D',
                        backgroundColor: '#fffaf0',
                        fontWeight: 700,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="tummyCm"
                      name="Tummy (cm)"
                      stroke="#619B8A"
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#A1C181', stroke: '#233D4D', strokeWidth: 2 }}
                      activeDot={{ r: 7, fill: '#619B8A' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Sleeping Breaths Trend Chart */}
          <section className="card">
            <h2 className="card-title">
              <TrendingUp size={20} color="#FE7F2D" />
              Sleeping Breaths Trend (bpm)
            </h2>
            {breathsChartData.length === 0 ? (
              <p className="empty-state">
                Log a sleeping breath count to see {activeCat.name}'s chart!
              </p>
            ) : (
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={breathsChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eadcc0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#233D4D', fontSize: 12, fontWeight: 700 }}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fill: '#233D4D', fontSize: 12, fontWeight: 700 }}
                      width={42}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '2px solid #233D4D',
                        backgroundColor: '#fffaf0',
                        fontWeight: 700,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="breathsPerMin"
                      name="Breaths/min"
                      stroke="#233D4D"
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#FCCA46', stroke: '#233D4D', strokeWidth: 2 }}
                      activeDot={{ r: 7, fill: '#233D4D' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* History Feed */}
          <section className="card">
            <h2 className="card-title">
              <ClipboardList size={20} color="#233D4D" />
              Recent Logs
            </h2>

            {logsLoading ? (
              <p className="empty-state">Loading logs...</p>
            ) : logs.length === 0 ? (
              <p className="empty-state">
                No entries yet. Log {activeCat.name}'s first update above!
              </p>
            ) : (
              <div className="log-list">
                {logs.map((log) => (
                  <article key={log.id} className="log-item">
                    <div className="log-header">
                      <span>
                        {log.date?.includes('T')
                          ? new Date(log.date).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })
                          : new Date(`${log.date}T12:00:00`).toLocaleDateString(
                              undefined,
                              {
                                month: 'short',
                                day: 'numeric',
                              }
                            )}
                      </span>
                      <div className="log-meta-right">
                        <span>by {log.loggedBy}</span>
                        <button
                          type="button"
                          className="delete-btn"
                          onClick={() => handleStartEdit(log)}
                          title="Edit entry"
                          aria-label="Edit entry"
                          style={{ marginRight: 6 }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="delete-btn"
                          onClick={() => handleDelete(log.id)}
                          title="Delete entry"
                          aria-label="Delete entry"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="log-badges">
                      {toLbs(log) !== null && (
                        <span className="badge badge-weight">
                          <Scale
                            size={12}
                            style={{ marginRight: 4, verticalAlign: 'middle' }}
                          />
                          {toLbs(log)} lbs
                        </span>
                      )}
                      {log.tummy != null && (
                        <span className="badge badge-tummy">
                          <Ruler
                            size={12}
                            style={{ marginRight: 4, verticalAlign: 'middle' }}
                          />
                          Tummy: {log.tummy} {log.tummyUnit || 'cm'}
                        </span>
                      )}
                      {log.breathsPerMin != null && (
                        <span className="badge badge-temp">
                          {log.breathsPerMin} breaths/min
                        </span>
                      )}
                      {log.medGiven && (
                        <span className="badge badge-med">
                          Med Given{log.dose ? `: ${log.dose}` : ''}
                        </span>
                      )}
                      {log.temp && (
                        <span className="badge badge-temp">
                          <Thermometer
                            size={12}
                            style={{ marginRight: 2, verticalAlign: 'middle' }}
                          />
                          {log.temp}°F
                        </span>
                      )}
                      <span className="badge badge-score">
                        Appetite: {log.appetite}/5
                      </span>
                      <span className="badge badge-score">
                        Energy: {log.energy}/5
                      </span>
                    </div>

                    {log.notes && <p className="log-notes">{log.notes}</p>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Restart Treatment Confirmation Modal */}
      {showRestartModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(35, 61, 77, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 100,
          }}
        >
          <div className="card" style={{ maxWidth: 400, width: '100%', margin: 0 }}>
            <h2 className="card-title">
              <RotateCcw size={20} color="#FE7F2D" />
              Restart Treatment?
            </h2>
            <p style={{ fontSize: '0.92rem', color: '#5c707d', marginBottom: 14 }}>
              All of {activeCat.name}'s current logs will be <strong>archived</strong> and will{' '}
              <strong>no longer be able to be edited</strong>. You can still view them anytime from Settings.
            </p>
            <div className="form-group">
              <label htmlFor="restart-date">New Day 1 Start Date</label>
              <input
                id="restart-date"
                type="date"
                value={restartStartDate}
                onChange={(e) => setRestartStartDate(e.target.value)}
                required
              />
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button
                type="button"
                onClick={() => setShowRestartModal(false)}
                disabled={settingsBusy}
                style={{
                  flex: 1,
                  padding: '11px 14px',
                  borderRadius: 12,
                  border: '2px solid #eadcc0',
                  background: '#fffdf8',
                  color: '#233D4D',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRestartTreatment}
                disabled={settingsBusy}
                className="btn-primary"
                style={{ flex: 1, padding: '11px 14px' }}
              >
                {settingsBusy ? 'Archiving...' : 'Archive & Restart'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
