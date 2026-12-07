import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Activity,
  ClipboardCheck,
  Dumbbell,
  FlaskConical,
  LogOut,
  Settings,
  Trophy,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CheckInSessionFlow } from './components/CheckInSessionFlow';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LeaderboardView } from './components/LeaderboardView';
import { OnboardingModal } from './components/OnboardingModal';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { ProgressHistoryView } from './components/ProgressHistoryView';
import { ResearcherConsole } from './components/ResearcherConsole';
import { WorkoutLibrary } from './components/WorkoutLibrary';
import { FHSU_SEED_WORKOUTS } from './data/rodeoSeedWorkouts';
import {
  BOOTSTRAPPED_PI_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  EVENT_GROUP_LABELS,
  LeaderboardEntry,
  UserProfile,
  Workout,
  WorkoutLog,
} from './types';

type NavTab = 'workouts' | 'checkin' | 'leaderboard' | 'history' | 'research' | 'profile';

function toEpochMs(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function RodeoAppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('workouts');
  const [sessionWorkout, setSessionWorkout] = useState<Workout | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [workoutsLoading, setWorkoutsLoading] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [myLogs, setMyLogs] = useState<WorkoutLog[]>([]);
  const [myLogsLoading, setMyLogsLoading] = useState(false);

  const [allLogs, setAllLogs] = useState<WorkoutLog[]>([]);
  const [rosterUsers, setRosterUsers] = useState<UserProfile[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setWorkouts([]);
        setLeaderboard([]);
        setMyLogs([]);
        setAllLogs([]);
        setRosterUsers([]);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !authUser) return;
    let cancelled = false;
    setProfileLoading(true);

    async function fetchProfile() {
      const uid = authUser!.uid;
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          // Ensure PI email always presents researcher view if already in admins/bootstrapped
          if (authUser!.email?.toLowerCase() === BOOTSTRAPPED_PI_EMAIL && data.role !== 'researcher') {
            setProfile({ ...data, role: 'researcher' });
          } else {
            setProfile(data);
          }
        } else {
          setProfile(null);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    }

    void fetchProfile();
    return () => {
      cancelled = true;
    };
  }, [authReady, authUser]);

  const loadWorkouts = useCallback(async () => {
    if (!authUser) return;
    setWorkoutsLoading(true);
    try {
      const q = query(
        collection(db, 'workouts'),
        where('weekNumber', '>=', 1),
        limit(60)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as Workout);
      list.sort((a, b) => a.weekNumber - b.weekNumber);
      setWorkouts(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'workouts');
    } finally {
      setWorkoutsLoading(false);
    }
  }, [authUser]);

  const loadMyLogs = useCallback(async () => {
    if (!authUser) return;
    setMyLogsLoading(true);
    try {
      const q = query(
        collection(db, 'workoutLogs'),
        where('uid', '==', authUser.uid),
        limit(60)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as WorkoutLog);
      list.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
      setMyLogs(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'workoutLogs');
    } finally {
      setMyLogsLoading(false);
    }
  }, [authUser]);

  const loadResearchData = useCallback(async () => {
    if (!profile || profile.role !== 'researcher') return;
    try {
      const [logsSnap, usersSnap] = await Promise.all([
        getDocs(query(collection(db, 'workoutLogs'), limit(250))),
        getDocs(query(collection(db, 'users'), limit(100))),
      ]);
      const logsList = logsSnap.docs.map((d) => d.data() as WorkoutLog);
      logsList.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
      setAllLogs(logsList);
      setRosterUsers(usersSnap.docs.map((d) => d.data() as UserProfile));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'workoutLogs');
    }
  }, [profile]);

  // Initial load once profile is established
  useEffect(() => {
    if (!authReady || !authUser || !profile) return;
    void loadWorkouts();
    void loadMyLogs();
    if (profile.role === 'researcher') {
      void loadResearchData();
    }
  }, [authReady, authUser, profile, loadWorkouts, loadMyLogs, loadResearchData]);

  // Live listener for team leaderboard
  useEffect(() => {
    if (!authReady || !authUser || !profile) return;
    setLeaderboardLoading(true);
    const lbQuery = query(
      collection(db, 'leaderboardEntries'),
      where('totalPoints', '>=', 0),
      limit(100)
    );
    const unsubscribe = onSnapshot(
      lbQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as LeaderboardEntry);
        setLeaderboard(items);
        setLeaderboardLoading(false);
      },
      (error) => {
        setLeaderboardLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'leaderboardEntries');
      }
    );
    return unsubscribe;
  }, [authReady, authUser, profile]);

  async function handleSeedCurriculum() {
    if (!authUser || !profile || profile.role !== 'researcher') return;

    let existingIds = new Set(workouts.map((w) => w.id));
    try {
      const snap = await getDocs(
        query(collection(db, 'workouts'), where('weekNumber', '>=', 1), limit(100))
      );
      existingIds = new Set(snap.docs.map((d) => d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'workouts');
    }

    const toInsert = FHSU_SEED_WORKOUTS.filter((w) => !existingIds.has(w.id));
    if (toInsert.length === 0) {
      await loadWorkouts();
      setToastMsg('All 8-week FHSU Rodeo workouts are already loaded.');
      return;
    }

    try {
      const batch = writeBatch(db);
      for (const item of toInsert) {
        batch.set(doc(db, 'workouts', item.id), {
          ...item,
          createdBy: authUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'workouts');
    }

    await loadWorkouts();
    setToastMsg(`Loaded ${toInsert.length} workouts into the team library.`);
  }

  async function handleUpdateExerciseVideo(workoutId: string, exerciseId: string, newUrl: string) {
    const target = workouts.find((w) => w.id === workoutId);
    if (!target) return;
    const updatedExercises = target.exercises.map((ex) =>
      ex.id === exerciseId ? { ...ex, videoUrl: newUrl } : ex
    );
    try {
      await updateDoc(doc(db, 'workouts', workoutId), {
        exercises: updatedExercises,
        updatedAt: serverTimestamp(),
      });
      setWorkouts((prev) =>
        prev.map((w) => (w.id === workoutId ? { ...w, exercises: updatedExercises } : w))
      );
      setToastMsg('Coaching video link saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workouts/${workoutId}`);
    }
  }

  function handleStartWorkout(workout: Workout) {
    setSessionWorkout(workout);
    setActiveTab('checkin');
  }

  async function handleCheckInCompleted(savedLog: WorkoutLog) {
    setSessionWorkout(null);
    setToastMsg(`Check-in recorded! +${savedLog.pointsAwarded} pts added to the team leaderboard.`);
    await loadMyLogs();
    if (profile?.role === 'researcher') {
      await loadResearchData();
    }
    setActiveTab('leaderboard');
  }

  if (!authReady || (authUser && profileLoading)) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="text-sm font-medium text-[#4B515C]">Loading FHSU Rodeo HEART Lab...</div>
      </div>
    );
  }

  if (!authUser) {
    return <AuthGate />;
  }

  if (!profile) {
    return (
      <OnboardingModal
        authUser={authUser}
        onComplete={(newProfile) => {
          setProfile(newProfile);
          setActiveTab('workouts');
        }}
      />
    );
  }

  const isResearcher = profile.role === 'researcher';
  const myLeaderboard = leaderboard.find((e) => e.uid === profile.uid);

  const navItems: { id: NavTab; label: string; icon: typeof Dumbbell }[] = [
    { id: 'workouts', label: 'Workouts', icon: Dumbbell },
    { id: 'checkin', label: 'Check-In', icon: ClipboardCheck },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'history', label: 'My Logs', icon: Activity },
    ...(isResearcher ? [{ id: 'research' as NavTab, label: 'HEART Lab', icon: FlaskConical }] : []),
    { id: 'profile', label: 'Profile', icon: Settings },
  ];

  const pageTitles: Record<NavTab, string> = {
    workouts: 'Workouts & Video Coaching',
    checkin: 'Pre / Post Workout Check-In',
    leaderboard: 'Team Leaderboard',
    history: 'My Progress & Readiness Logs',
    research: 'HEART Lab Researcher Console',
    profile: 'Athlete Profile & Privacy',
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#111315] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E4E2DC]">
        <div className="h-16 px-6 flex items-center border-b border-[#E4E2DC]">
          <span className="font-display font-bold text-base tracking-tight text-[#111315] whitespace-nowrap">
            FHSU Rodeo HEART Lab
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111315] text-white'
                    : 'text-[#4B515C] hover:text-[#111315] hover:bg-[#F8F7F4]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F5C249]' : 'text-[#767D89]'}`} />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E2DC] space-y-3">
          <div className="text-xs space-y-0.5">
            <div className="font-semibold text-[#111315] truncate">{profile.displayName}</div>
            <div className="text-[#767D89] truncate">
              {EVENT_GROUP_LABELS[profile.eventGroup]} · ID {profile.participantId}
            </div>
            <div className="font-mono-nums text-[#C88A11] font-semibold pt-1">
              {myLeaderboard?.totalPoints ?? 0} pts · {myLeaderboard?.currentStreak ?? 0} wk streak
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-[#4B515C] border border-[#E4E2DC] rounded-lg hover:text-[#111315] hover:bg-[#F8F7F4] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (3-zone contract / compact mobile top bar) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-[#E4E2DC] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display font-bold text-sm text-[#111315] whitespace-nowrap shrink-0">
              FHSU Rodeo
            </span>
            <span className="hidden lg:inline font-display font-semibold text-base text-[#111315] truncate">
              {pageTitles[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline font-mono-nums text-xs text-[#4B515C] whitespace-nowrap">
              {myLeaderboard?.totalPoints ?? 0} pts
            </span>
            {activeTab !== 'checkin' && (
              <button
                type="button"
                onClick={() => {
                  setSessionWorkout(workouts[0] || null);
                  setActiveTab('checkin');
                }}
                className="px-3.5 py-2 bg-[#C88A11] hover:bg-[#AD750B] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                New Check-In
              </button>
            )}
            <button
              type="button"
              onClick={() => signOut(auth)}
              aria-label="Sign Out"
              className="lg:hidden p-2 text-[#4B515C] hover:text-[#111315] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
          {toastMsg && (
            <div className="p-3.5 bg-[#FEF7E6] border border-[#F3DFB1] rounded-xl flex items-center justify-between gap-3 text-xs font-medium text-[#111315]">
              <span>{toastMsg}</span>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-[#767D89] hover:text-[#111315] font-semibold cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'workouts' && (
            <WorkoutLibrary
              workouts={workouts}
              loading={workoutsLoading}
              isResearcher={isResearcher}
              defaultEventGroup={profile.eventGroup}
              onStartWorkout={handleStartWorkout}
              onSeedCurriculum={isResearcher ? handleSeedCurriculum : undefined}
              onUpdateExerciseVideo={isResearcher ? handleUpdateExerciseVideo : undefined}
            />
          )}

          {activeTab === 'checkin' && (
            <CheckInSessionFlow
              profile={profile}
              workouts={workouts}
              initialWorkout={sessionWorkout}
              onCancel={() => {
                setSessionWorkout(null);
                setActiveTab('workouts');
              }}
              onCompleted={handleCheckInCompleted}
            />
          )}

          {activeTab === 'leaderboard' && (
            <LeaderboardView
              entries={leaderboard}
              currentUid={profile.uid}
              loading={leaderboardLoading}
            />
          )}

          {activeTab === 'history' && (
            <ProgressHistoryView
              logs={myLogs}
              loading={myLogsLoading}
              onGoToWorkouts={() => setActiveTab('workouts')}
            />
          )}

          {activeTab === 'research' && isResearcher && (
            <ResearcherConsole
              profile={profile}
              workouts={workouts}
              allLogs={allLogs}
              rosterUsers={rosterUsers}
              onSeedCurriculum={handleSeedCurriculum}
              onRefreshResearchData={async () => {
                await Promise.all([loadWorkouts(), loadResearchData()]);
              }}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileSettingsView
              profile={profile}
              onUpdated={(updated) => {
                setProfile(updated);
                setToastMsg('Profile and leaderboard preferences updated.');
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (<= 15% viewport height cap, >= 44px touch targets) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E2DC]"
      >
        <div
          className="grid h-16 items-center"
          style={{ gridTemplateColumns: `repeat(${Math.min(5, navItems.length)}, minmax(0, 1fr))` }}
        >
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer ${
                  active ? 'text-[#C88A11]' : 'text-[#4B515C]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold tracking-tight truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RodeoAppShell />
    </ErrorBoundary>
  );
}
