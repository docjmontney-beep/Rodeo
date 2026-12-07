import { useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DisplayPreference, EVENT_GROUP_LABELS, EventGroup, UserProfile } from '../types';

interface ProfileSettingsViewProps {
  profile: UserProfile;
  onUpdated: (updated: UserProfile) => void;
}

export function ProfileSettingsView({ profile, onUpdated }: ProfileSettingsViewProps) {
  const [participantId, setParticipantId] = useState(profile.participantId);
  const [alias, setAlias] = useState(profile.alias);
  const [displayPreference, setDisplayPreference] = useState<DisplayPreference>(profile.displayPreference);
  const [primaryEvents, setPrimaryEvents] = useState(profile.primaryEvents);
  const [eventGroup, setEventGroup] = useState<EventGroup>(profile.eventGroup);
  const [preferredDifficulty, setPreferredDifficulty] = useState<'easy' | 'hard'>(
    profile.preferredDifficulty
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function getPublicLabel(pref: DisplayPreference, nextAlias: string, nextPid: string): string {
    if (pref === 'fullName') return profile.displayName.slice(0, 80);
    if (pref === 'nickname') return (nextAlias.trim() || nextPid).slice(0, 80);
    return (nextPid.trim() || nextAlias).slice(0, 80);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleanPid = participantId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanPid.length < 2) {
      setMessage('Participant ID must be at least 2 valid characters.');
      return;
    }

    setSaving(true);
    setMessage(null);

    const updated: UserProfile = {
      ...profile,
      participantId: cleanPid.slice(0, 40),
      alias: alias.trim().slice(0, 60) || cleanPid,
      displayPreference,
      primaryEvents: primaryEvents.trim().slice(0, 160) || 'Rodeo',
      eventGroup,
      preferredDifficulty,
    };

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', profile.uid), {
        participantId: updated.participantId,
        alias: updated.alias,
        displayPreference: updated.displayPreference,
        primaryEvents: updated.primaryEvents,
        eventGroup: updated.eventGroup,
        preferredDifficulty: updated.preferredDifficulty,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'leaderboardEntries', profile.uid), {
        publicLabel: getPublicLabel(updated.displayPreference, updated.alias, updated.participantId),
        eventGroup: updated.eventGroup,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      onUpdated(updated);
      setMessage('Profile & leaderboard privacy preferences saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl bg-white border border-[#E4E2DC] rounded-xl p-6 space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-[#111315]">
          Athlete Profile & Leaderboard Privacy
        </h2>
        <p className="text-xs text-[#4B515C] mt-1">
          Signed in as {profile.email} · Role: {profile.role === 'researcher' ? 'Researcher / Coach' : 'Athlete'}
        </p>
      </div>

      {message && (
        <div className="p-3 bg-[#FEF7E6] border border-[#F3DFB1] rounded-lg text-xs font-medium text-[#111315]">
          {message}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Participant ID</label>
            <input
              type="text"
              value={participantId}
              onChange={(e) => setParticipantId(e.target.value)}
              maxLength={40}
              required
              className="w-full px-3 py-2 text-sm font-mono-nums bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Alias / Nickname</label>
            <input
              type="text"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              maxLength={60}
              required
              className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Leaderboard Name Display</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'alias', label: 'Participant ID' },
                { id: 'nickname', label: 'Nickname' },
                { id: 'fullName', label: 'Real Name' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDisplayPreference(opt.id)}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  displayPreference === opt.id
                    ? 'border-[#C88A11] bg-[#FEF7E6] text-[#111315]'
                    : 'border-[#E4E2DC] bg-white text-[#4B515C]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Primary Event Group</label>
            <select
              value={eventGroup}
              onChange={(e) => setEventGroup(e.target.value as EventGroup)}
              className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
            >
              {(Object.keys(EVENT_GROUP_LABELS) as EventGroup[]).map((g) => (
                <option key={g} value={g}>
                  {EVENT_GROUP_LABELS[g]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Preferred Lifting Track</label>
            <select
              value={preferredDifficulty}
              onChange={(e) => setPreferredDifficulty(e.target.value as 'easy' | 'hard')}
              className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
            >
              <option value="easy">Easy / Regression</option>
              <option value="hard">Hard / Progression</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Specific Event(s)</label>
          <input
            type="text"
            value={primaryEvents}
            onChange={(e) => setPrimaryEvents(e.target.value)}
            maxLength={160}
            required
            className="w-full px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 bg-[#111315] hover:bg-[#262A2F] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>
    </div>
  );
}
