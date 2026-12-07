import { useState } from 'react';
import { User } from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  BOOTSTRAPPED_PI_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { DisplayPreference, EventGroup, EVENT_GROUP_LABELS, UserProfile } from '../types';
import { getIsoWeekKey } from '../utils/dateUtils';

interface OnboardingModalProps {
  authUser: User;
  onComplete: (profile: UserProfile) => void;
}

export function OnboardingModal({ authUser, onComplete }: OnboardingModalProps) {
  const isBootstrappedPI = authUser.email?.toLowerCase() === BOOTSTRAPPED_PI_EMAIL;
  const defaultAlias = `Rider-${authUser.uid.slice(0, 4).toUpperCase()}`;

  const [participantId, setParticipantId] = useState(
    isBootstrappedPI ? 'PI-HEARTLAB' : `FHSU-${authUser.uid.slice(0, 5).toUpperCase()}`
  );
  const [alias, setAlias] = useState(
    isBootstrappedPI ? 'Dr. Montney (HEART Lab)' : defaultAlias
  );
  const [displayPreference, setDisplayPreference] = useState<DisplayPreference>(
    isBootstrappedPI ? 'fullName' : 'alias'
  );
  const [primaryEvents, setPrimaryEvents] = useState(
    isBootstrappedPI ? 'Research Lead / Coaching' : 'Team Roping, Calf Roping'
  );
  const [eventGroup, setEventGroup] = useState<EventGroup>('roping');
  const [preferredDifficulty, setPreferredDifficulty] = useState<'easy' | 'hard'>('easy');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sanitizedDisplayName = (authUser.displayName || authUser.email?.split('@')[0] || 'FHSU Athlete').slice(0, 100);

  function computePublicLabel(pref: DisplayPreference, customAlias: string): string {
    if (pref === 'fullName') return sanitizedDisplayName.slice(0, 80);
    if (pref === 'nickname') return (customAlias.trim() || defaultAlias).slice(0, 80);
    return (participantId.trim() || customAlias.trim() || defaultAlias).slice(0, 80);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanParticipantId = participantId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanParticipantId.length < 2) {
      setErrorMsg('Participant ID must be at least 2 letters, numbers, dashes, or underscores.');
      return;
    }
    if (!alias.trim()) {
      setErrorMsg('Please enter an alias or nickname.');
      return;
    }
    if (!primaryEvents.trim()) {
      setErrorMsg('Please enter your primary rodeo event(s).');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const role = isBootstrappedPI ? 'researcher' : 'athlete';
    const userRef = doc(db, 'users', authUser.uid);
    const lbRef = doc(db, 'leaderboardEntries', authUser.uid);

    const profilePayload: UserProfile = {
      uid: authUser.uid,
      email: authUser.email || '',
      displayName: sanitizedDisplayName,
      role,
      participantId: cleanParticipantId.slice(0, 40),
      alias: alias.trim().slice(0, 60),
      displayPreference,
      primaryEvents: primaryEvents.trim().slice(0, 160),
      eventGroup,
      preferredDifficulty,
    };

    try {
      const batch = writeBatch(db);
      batch.set(userRef, {
        ...profilePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(lbRef, {
        uid: authUser.uid,
        publicLabel: computePublicLabel(displayPreference, alias),
        eventGroup,
        totalPoints: 0,
        workoutPoints: 0,
        challengePoints: 0,
        sessionsCompleted: 0,
        currentStreak: 0,
        weeklySessions: 0,
        lastWeekKey: getIsoWeekKey(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      onComplete(profilePayload);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `users/${authUser.uid}`);
      } catch (wrapped) {
        setErrorMsg(
          wrapped instanceof Error ? wrapped.message : 'Could not save profile. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-xl w-full bg-white border border-[#E4E2DC] rounded-xl p-6 sm:p-8">
        <p className="text-xs font-medium text-[#767D89] mb-1">
          FHSU Rodeo Team Research Study · Profile Setup
        </p>
        <h1 className="font-display text-2xl font-bold text-[#111315] mb-2">
          Complete Your Athlete & Study Profile
        </h1>
        <p className="text-sm text-[#4B515C] mb-6">
          Your Participant ID keeps your research logs de-identified, while your display preference controls how teammates see you on the leaderboard.
        </p>

        {errorMsg && (
          <div className="mb-4 p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-sm text-[#B91C1C]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#111315] mb-1.5">
                Participant ID (IRB Code)
              </label>
              <input
                type="text"
                value={participantId}
                onChange={(e) => setParticipantId(e.target.value)}
                placeholder="e.g. 041928"
                maxLength={40}
                required
                className="w-full px-3.5 py-2.5 text-sm font-mono-nums bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
              />
              <p className="text-[11px] text-[#767D89] mt-1">
                Tip: Birth month + last 4 phone digits + day (letters/numbers/dashes)
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111315] mb-1.5">
                Leaderboard Alias / Nickname
              </label>
              <input
                type="text"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="e.g. TigerRoper24"
                maxLength={60}
                required
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111315] mb-1.5">
              Leaderboard Display Preference
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'alias', label: 'Participant ID', hint: 'Maximum privacy' },
                  { id: 'nickname', label: 'Opt-In Nickname', hint: 'Shows alias' },
                  { id: 'fullName', label: 'Real Name', hint: sanitizedDisplayName },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDisplayPreference(opt.id)}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    displayPreference === opt.id
                      ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                      : 'border-[#E4E2DC] bg-white text-[#4B515C] hover:border-[#C88A11]/50'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] text-[#767D89] truncate mt-0.5">{opt.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#111315] mb-1.5">
                Primary Event Group
              </label>
              <select
                value={eventGroup}
                onChange={(e) => setEventGroup(e.target.value as EventGroup)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
              >
                {(Object.keys(EVENT_GROUP_LABELS) as EventGroup[]).map((group) => (
                  <option key={group} value={group}>
                    {EVENT_GROUP_LABELS[group]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111315] mb-1.5">
                Default Lifting Track
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPreferredDifficulty('easy')}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    preferredDifficulty === 'easy'
                      ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                      : 'border-[#E4E2DC] bg-white text-[#4B515C]'
                  }`}
                >
                  Easy Track
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredDifficulty('hard')}
                  className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    preferredDifficulty === 'hard'
                      ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                      : 'border-[#E4E2DC] bg-white text-[#4B515C]'
                  }`}
                >
                  Hard Track
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#111315] mb-1.5">
              Specific Event(s)
            </label>
            <input
              type="text"
              value={primaryEvents}
              onChange={(e) => setPrimaryEvents(e.target.value)}
              placeholder="e.g. Tie-Down Roping, Steer Wrestling, Barrel Racing"
              maxLength={160}
              required
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 bg-[#111315] hover:bg-[#262A2F] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            {submitting ? 'Saving Profile...' : 'Save & Enter Training Hub'}
          </button>
        </form>
      </div>
    </div>
  );
}
