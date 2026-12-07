import { useMemo, useState } from 'react';
import { Trophy, Flame, Users, CalendarCheck } from 'lucide-react';
import { EVENT_GROUP_LABELS, EventGroup, LeaderboardEntry } from '../types';
import { getIsoWeekKey } from '../utils/dateUtils';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  currentUid: string;
  loading: boolean;
}

type LeaderboardTab = 'points' | 'streaks' | 'groups' | 'weekly';

export function LeaderboardView({ entries, currentUid, loading }: LeaderboardViewProps) {
  const [tab, setTab] = useState<LeaderboardTab>('points');
  const [groupFilter, setGroupFilter] = useState<EventGroup | 'all'>('all');
  const currentWeekKey = getIsoWeekKey();

  const filteredEntries = useMemo(() => {
    const base =
      groupFilter === 'all' ? entries : entries.filter((e) => e.eventGroup === groupFilter);

    if (tab === 'points') {
      return [...base].sort((a, b) => b.totalPoints - a.totalPoints || b.sessionsCompleted - a.sessionsCompleted);
    }
    if (tab === 'streaks') {
      return [...base].sort((a, b) => b.currentStreak - a.currentStreak || b.sessionsCompleted - a.sessionsCompleted);
    }
    if (tab === 'weekly') {
      return [...base].sort((a, b) => {
        const aWk = a.lastWeekKey === currentWeekKey ? a.weeklySessions : 0;
        const bWk = b.lastWeekKey === currentWeekKey ? b.weeklySessions : 0;
        return bWk - aWk || b.totalPoints - a.totalPoints;
      });
    }
    return base;
  }, [entries, groupFilter, tab, currentWeekKey]);

  const groupStandings = useMemo(() => {
    const groups: EventGroup[] = ['roping', 'roughstock', 'dismounting', 'speed'];
    return groups
      .map((group) => {
        const members = entries.filter((e) => e.eventGroup === group);
        const totalPoints = members.reduce((sum, m) => sum + m.totalPoints, 0);
        const totalSessions = members.reduce((sum, m) => sum + m.sessionsCompleted, 0);
        const avgPoints = members.length > 0 ? Math.round(totalPoints / members.length) : 0;
        return {
          group,
          label: EVENT_GROUP_LABELS[group],
          memberCount: members.length,
          totalPoints,
          avgPoints,
          totalSessions,
        };
      })
      .sort((a, b) => b.avgPoints - a.avgPoints || b.totalPoints - a.totalPoints);
  }, [entries]);

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <div className="bg-white border border-[#E4E2DC] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111315]">
              FHSU Rodeo Team Leaderboard
            </h2>
            <p className="text-xs text-[#4B515C] mt-0.5">
              Displays each athlete’s chosen Alias, Nickname, or Name · Earn points for TFC lifts, Barn breakouts, and Weekly Challenges.
            </p>
          </div>

          {tab !== 'groups' && (
            <select
              aria-label="Filter leaderboard by event group"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value as EventGroup | 'all')}
              className="px-3 py-2 text-xs font-medium bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
            >
              <option value="all">All Event Groups</option>
              <option value="roping">Roping</option>
              <option value="roughstock">Roughstock</option>
              <option value="dismounting">Dismounting</option>
              <option value="speed">Speed (Barrels)</option>
            </select>
          )}
        </div>

        {/* Segmented Leaderboard Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'points' as LeaderboardTab, label: 'Points & Challenges', icon: Trophy },
            { id: 'streaks' as LeaderboardTab, label: 'Streaks & Volume', icon: Flame },
            { id: 'groups' as LeaderboardTab, label: 'Event Groups', icon: Users },
            { id: 'weekly' as LeaderboardTab, label: 'Weekly Consistency', icon: CalendarCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer min-h-[42px] ${
                  active
                    ? 'bg-[#111315] text-white border-[#111315]'
                    : 'bg-[#F8F7F4] text-[#4B515C] border-[#E4E2DC] hover:text-[#111315]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#F5C249]' : 'text-[#767D89]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-6 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 bg-[#F8F7F4] rounded-lg animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="bg-white border border-[#E4E2DC] rounded-xl p-8 text-center">
          <p className="text-sm text-[#4B515C]">
            No athletes have joined the leaderboard yet. Complete your first check-in to claim the top spot.
          </p>
        </div>
      ) : tab === 'groups' ? (
        /* Event Group Team Standings */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groupStandings.map((g, index) => (
            <div
              key={g.group}
              className="bg-white border border-[#E4E2DC] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-mono-nums font-semibold text-[#C88A11]">
                    Rank #{index + 1}
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#111315] mt-0.5">
                    {g.label}
                  </h3>
                  <p className="text-xs text-[#767D89] mt-0.5">
                    {g.memberCount} {g.memberCount === 1 ? 'athlete' : 'athletes'} enrolled
                  </p>
                </div>
                <div className="text-right">
                  <div className="font-mono-nums text-2xl font-bold text-[#111315]">
                    {g.avgPoints}
                  </div>
                  <div className="text-[11px] text-[#767D89]">avg pts / athlete</div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E4E2DC] flex items-center justify-between text-xs text-[#4B515C] font-mono-nums">
                <span>Total Group Points: {g.totalPoints}</span>
                <span>Completed Sessions: {g.totalSessions}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Individual Tabular Leaderboard */
        <div className="bg-white border border-[#E4E2DC] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E2DC] bg-[#F8F7F4] text-[11px] font-semibold text-[#767D89]">
                  <th className="py-3 px-4 w-14">Rank</th>
                  <th className="py-3 px-4">Athlete</th>
                  <th className="py-3 px-4">Event Group</th>
                  {tab === 'points' && (
                    <>
                      <th className="py-3 px-4 text-right">Workouts</th>
                      <th className="py-3 px-4 text-right">Challenges</th>
                      <th className="py-3 px-4 text-right">Total Pts</th>
                    </>
                  )}
                  {tab === 'streaks' && (
                    <>
                      <th className="py-3 px-4 text-right">Sessions</th>
                      <th className="py-3 px-4 text-right">Week Streak</th>
                    </>
                  )}
                  {tab === 'weekly' && (
                    <>
                      <th className="py-3 px-4 text-right">This Week ({currentWeekKey})</th>
                      <th className="py-3 px-4 text-right">Target (2/wk)</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DC] text-sm">
                {filteredEntries.map((entry, idx) => {
                  const isSelf = entry.uid === currentUid;
                  const weeklyDone = entry.lastWeekKey === currentWeekKey ? entry.weeklySessions : 0;
                  const weeklyPct = Math.min(100, Math.round((weeklyDone / 2) * 100));

                  return (
                    <tr
                      key={entry.uid}
                      className={isSelf ? 'bg-[#FEF7E6]/70' : 'hover:bg-[#F8F7F4]/60'}
                    >
                      <td className="py-3.5 px-4 font-mono-nums font-bold text-[#111315]">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#111315]">
                          {entry.publicLabel}
                          {isSelf && (
                            <span className="ml-2 text-xs font-medium text-[#C88A11]">(You)</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4B515C]">
                        {EVENT_GROUP_LABELS[entry.eventGroup]}
                      </td>

                      {tab === 'points' && (
                        <>
                          <td className="py-3.5 px-4 text-right font-mono-nums text-xs text-[#4B515C]">
                            {entry.workoutPoints}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-nums text-xs text-[#4B515C]">
                            {entry.challengePoints}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-[#111315]">
                            {entry.totalPoints}
                          </td>
                        </>
                      )}

                      {tab === 'streaks' && (
                        <>
                          <td className="py-3.5 px-4 text-right font-mono-nums text-xs text-[#4B515C]">
                            {entry.sessionsCompleted}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-[#111315]">
                            {entry.currentStreak} wk{entry.currentStreak === 1 ? '' : 's'}
                          </td>
                        </>
                      )}

                      {tab === 'weekly' && (
                        <>
                          <td className="py-3.5 px-4 text-right font-mono-nums font-bold text-[#111315]">
                            {weeklyDone}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-2 justify-end">
                              <div className="w-20 h-2 bg-[#E4E2DC] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#C88A11]"
                                  style={{ width: `${weeklyPct}%` }}
                                />
                              </div>
                              <span className="font-mono-nums text-xs text-[#4B515C] w-9 text-right">
                                {weeklyPct}%
                              </span>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
