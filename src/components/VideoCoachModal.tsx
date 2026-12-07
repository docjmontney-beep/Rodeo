import { useState } from 'react';
import { X, ExternalLink, CheckCircle2, Circle, Video, Users, Save } from 'lucide-react';
import { ExerciseItem } from '../types';
import { getYouTubeEmbedUrl, isSafeHttpUrl } from '../utils/videoUtils';

interface VideoCoachModalProps {
  exercise: ExerciseItem;
  workoutTitle: string;
  isResearcher: boolean;
  onClose: () => void;
  onUpdateVideoUrl?: (exerciseId: string, newUrl: string) => Promise<void>;
}

export function VideoCoachModal({
  exercise,
  workoutTitle,
  isResearcher,
  onClose,
  onUpdateVideoUrl,
}: VideoCoachModalProps) {
  const [checkedCues, setCheckedCues] = useState<Record<number, boolean>>({});
  const [editingUrl, setEditingUrl] = useState(exercise.videoUrl || '');
  const [savingUrl, setSavingUrl] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const embedUrl = getYouTubeEmbedUrl(exercise.videoUrl);
  const hasExternalLink = !embedUrl && isSafeHttpUrl(exercise.videoUrl);
  const youtubeSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exercise.name} exercise form tutorial`
  )}`;

  function toggleCue(idx: number) {
    setCheckedCues((prev) => ({ ...prev, [idx]: !prev[idx] }));
  }

  async function handleSaveLink(e: React.FormEvent) {
    e.preventDefault();
    if (!onUpdateVideoUrl) return;
    const trimmed = editingUrl.trim();
    if (trimmed && !isSafeHttpUrl(trimmed)) {
      setSaveMessage('Please enter a valid http:// or https:// URL.');
      return;
    }
    setSavingUrl(true);
    setSaveMessage(null);
    try {
      await onUpdateVideoUrl(exercise.id, trimmed);
      setSaveMessage('Video link updated.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Failed to update video link.');
    } finally {
      setSavingUrl(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-coach-title"
    >
      <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[#E4E2DC]">
        <div className="sticky top-0 z-10 bg-white border-b border-[#E4E2DC] px-5 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#767D89] truncate">{workoutTitle}</p>
            <h2 id="video-coach-title" className="font-display text-lg font-bold text-[#111315]">
              {exercise.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-[#E4E2DC] text-[#4B515C] hover:text-[#111315] hover:bg-[#F8F7F4] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Video Player Area */}
          {embedUrl ? (
            <div className="aspect-video w-full rounded-lg overflow-hidden bg-[#111315] border border-[#E4E2DC]">
              <iframe
                src={embedUrl}
                title={`${exercise.name} coaching video`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : hasExternalLink ? (
            <div className="rounded-lg border border-[#E4E2DC] bg-[#F8F7F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Video className="w-5 h-5 text-[#C88A11] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#111315]">External Coaching Video Linked</p>
                  <p className="text-xs text-[#4B515C] break-all mt-0.5">{exercise.videoUrl}</p>
                </div>
              </div>
              <a
                href={exercise.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#111315] text-white text-xs font-semibold rounded-lg hover:bg-[#262A2F] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open Video</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <div className="rounded-lg border border-[#E4E2DC] bg-[#F8F7F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Video className="w-5 h-5 text-[#767D89] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#111315]">Coach Video Slot Ready</p>
                  <p className="text-xs text-[#4B515C] mt-0.5">
                    No custom team video linked yet. Use the form cues below or search reference tutorials.
                  </p>
                </div>
              </div>
              <a
                href={youtubeSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-[#E4E2DC] text-[#111315] text-xs font-semibold rounded-lg hover:border-[#C88A11] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Find Form Demo</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Rodeo Relevance & Prescription */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B515C] font-mono-nums">
              <span className="font-semibold text-[#111315]">{exercise.sets} sets</span>
              <span aria-hidden="true">·</span>
              <span>{exercise.repsOrTime}</span>
              <span aria-hidden="true">·</span>
              <span className="font-sans">{exercise.muscles}</span>
            </div>

            <div className="p-4 rounded-lg bg-[#FEF7E6] border border-[#F3DFB1]">
              <p className="text-xs font-semibold text-[#926206] mb-1">
                The Why — Rodeo Performance Transfer
              </p>
              <p className="text-sm text-[#111315] leading-relaxed">{exercise.rodeoWhy}</p>
            </div>
          </div>

          {/* Easy / Hard Variations & Partner Cue */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-lg border border-[#E4E2DC] bg-white">
              <p className="text-xs font-semibold text-[#15803D] mb-1">Easy / Pain Modification</p>
              <p className="text-xs text-[#4B515C] leading-relaxed">{exercise.easyMod}</p>
            </div>
            <div className="p-3.5 rounded-lg border border-[#E4E2DC] bg-white">
              <p className="text-xs font-semibold text-[#C88A11] mb-1">Hard / Progression</p>
              <p className="text-xs text-[#4B515C] leading-relaxed">{exercise.hardMod}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-[#4B515C] p-3.5 rounded-lg bg-[#F8F7F4] border border-[#E4E2DC]">
            <Users className="w-4 h-4 text-[#111315] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#111315]">Partner Accountability: </span>
              {exercise.partnerCue}
            </div>
          </div>

          {/* Interactive Form Cue Checklist */}
          <div>
            <p className="text-xs font-semibold text-[#111315] mb-2.5">
              Form Checklist (Tap to confirm before lifting)
            </p>
            <div className="divide-y divide-[#E4E2DC] border border-[#E4E2DC] rounded-lg">
              {exercise.formCues.map((cue, idx) => {
                const checked = Boolean(checkedCues[idx]);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleCue(idx)}
                    className="w-full px-3.5 py-3 flex items-start gap-3 text-left hover:bg-[#F8F7F4] transition-colors cursor-pointer"
                  >
                    {checked ? (
                      <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#767D89] shrink-0 mt-0.5" />
                    )}
                    <span className={`text-sm ${checked ? 'text-[#767D89] line-through' : 'text-[#111315]'}`}>
                      {cue}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Researcher Video Link Editor */}
          {isResearcher && onUpdateVideoUrl && (
            <form onSubmit={handleSaveLink} className="pt-4 border-t border-[#E4E2DC] space-y-2.5">
              <label className="block text-xs font-semibold text-[#111315]">
                Researcher / Coach: Attach or Update YouTube / Video Link
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={editingUrl}
                  onChange={(e) => setEditingUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="flex-1 px-3 py-2 text-sm bg-[#F8F7F4] border border-[#E4E2DC] rounded-lg focus:outline-none focus:border-[#C88A11]"
                />
                <button
                  type="submit"
                  disabled={savingUrl}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#111315] text-white text-xs font-semibold rounded-lg hover:bg-[#262A2F] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingUrl ? 'Saving...' : 'Save Link'}
                </button>
              </div>
              {saveMessage && (
                <p className="text-xs text-[#4B515C]">{saveMessage}</p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
