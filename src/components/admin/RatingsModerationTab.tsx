import { Loader2, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { deleteRatingAndRecalculate } from '../../lib/adminRtdb';
import {
  type AppRatingReview,
  type LiveAppStats,
  subscribeToAppRatings,
} from '../../lib/firebase';

interface RatingsModerationTabProps {
  liveStats: LiveAppStats;
  showToast: (kind: 'ok' | 'err', text: string) => void;
}

export function RatingsModerationTab({ liveStats, showToast }: RatingsModerationTabProps) {
  const [reviews, setReviews] = useState<AppRatingReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToAppRatings((items) => {
      setReviews(items);
      setLoading(false);
    }, 200);
    return unsub;
  }, []);

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteRatingAndRecalculate(id);
      setConfirmId(null);
      showToast('ok', 'Review deleted and /app_stats/rating recalculated.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to delete review.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#111111]">
            Ratings &amp; Comments ({reviews.length})
          </h2>
          <p className="text-xs text-neutral-500">
            Deleting a review automatically updates <code className="font-mono font-bold">/app_stats/rating</code>.
          </p>
        </div>

        <div className="rounded-2xl bg-[#111111] text-white px-4 py-2.5 inline-flex items-center gap-2.5">
          <Star className="w-4 h-4 text-[#FFD600] fill-[#FFD600]" />
          <span className="font-display text-lg font-extrabold tabular-nums">
            {liveStats.ratingAverage !== null ? liveStats.ratingAverage.toFixed(1) : '—'}
          </span>
          <span className="text-xs text-neutral-400 tabular-nums">
            ({liveStats.ratingCount} total)
          </span>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 flex items-center justify-center gap-2.5 text-sm text-neutral-600">
          <Loader2 className="w-5 h-5 animate-spin" />
          Loading reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 text-center text-sm text-neutral-500">
          No ratings submitted yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {reviews.map((review) => {
            const busy = busyId === review.id;
            const confirming = confirmId === review.id;
            return (
              <article key={review.id} className="rounded-2xl bg-white border border-[#E5E5DF] p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-extrabold text-[#111111]">
                        {review.name}
                      </h3>
                      {review.role && (
                        <span className="px-2 py-0.5 rounded-md bg-[#FFF9D6] border border-[#FFD600] text-[10px] font-bold text-[#111111]">
                          {review.role}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 mt-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= review.stars ? 'text-[#FFD600] fill-[#FFD600]' : 'text-neutral-300'
                          }`}
                        />
                      ))}
                      {review.createdAt && (
                        <span className="text-[11px] text-neutral-400 ml-2 tabular-nums">
                          {review.createdAt.toLocaleDateString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>

                  {confirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(review.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                      >
                        {busy ? 'Deleting...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-neutral-100 text-neutral-700 text-[11px] font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(review.id)}
                      aria-label="Delete review"
                      className="p-2 rounded-xl text-neutral-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                  {review.comment}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
