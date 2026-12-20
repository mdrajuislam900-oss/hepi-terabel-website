import { AlertCircle, CheckCircle2, Loader2, MessageSquare, Star } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  type AppRatingReview,
  type LiveAppStats,
  type ReviewerRole,
  submitAppRating,
  subscribeToAppRatings,
} from '../lib/firebase';

interface RatingsSectionProps {
  liveStats: LiveAppStats;
}

const ROLE_OPTIONS: Exclude<ReviewerRole, ''>[] = ['Rider', 'Captain', 'Distributor'];

const STAR_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

function formatReviewDate(date: Date | null): string {
  if (!date) return 'Just now';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function RatingsSection({ liveStats }: RatingsSectionProps) {
  const [reviews, setReviews] = useState<AppRatingReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);

  const [stars, setStars] = useState(0);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [name, setName] = useState('');
  const [role, setRole] = useState<ReviewerRole>('');
  const [comment, setComment] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToAppRatings((items) => {
      setReviews(items);
      setLoadingReviews(false);
    });
    return unsubscribe;
  }, []);

  const activeStar = hoveredStar || stars;
  const hasSummaryRating = liveStats.ratingAverage !== null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);
    setSubmittedSuccess(false);

    if (stars < 1 || stars > 5) {
      setErrorMsg('Please select a star rating from 1 to 5.');
      return;
    }
    if (name.trim().length < 2) {
      setErrorMsg('Please enter your name (at least 2 characters).');
      return;
    }
    if (comment.trim().length < 5) {
      setErrorMsg('Please write a short comment (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await submitAppRating({ stars, name, role, comment });
      setStars(0);
      setHoveredStar(0);
      setName('');
      setRole('');
      setComment('');
      setSubmittedSuccess(true);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setErrorMsg(`Could not submit your review: ${reason}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="app-ratings" className="mt-16 pt-16 border-t border-white/10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-xl">
          <p className="text-sm font-semibold text-[#FFD600] mb-2">Rider &amp; Partner Reviews</p>
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
            Rate your Hepi Terabel experience
          </h3>
        </div>

        <div className="inline-flex items-center gap-4 rounded-2xl bg-[#1A1A1A] border border-white/10 px-5 py-3.5 self-start md:self-auto">
          <div className="flex items-center gap-1.5">
            <Star className="w-5 h-5 text-[#FFD600] fill-[#FFD600]" />
            <span className="font-display text-2xl font-extrabold text-white tabular-nums">
              {hasSummaryRating ? liveStats.ratingAverage!.toFixed(1) : '—'}
            </span>
          </div>
          <div className="h-7 w-px bg-white/10" aria-hidden="true" />
          <div className="text-xs leading-tight">
            <p className="font-bold text-white">
              {hasSummaryRating ? 'Average Rating' : 'No ratings yet'}
            </p>
            <p className="text-neutral-400 tabular-nums">
              {liveStats.ratingCount > 0
                ? `${liveStats.ratingCount.toLocaleString('en-IN')} ${
                    liveStats.ratingCount === 1 ? 'review' : 'reviews'
                  }`
                : 'Be the first to rate'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Rating & Comment Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-5 rounded-3xl bg-[#1A1A1A] border border-white/10 p-6 sm:p-7 space-y-5"
        >
          <div>
            <h4 className="font-display text-lg font-bold text-white">Leave a Rating &amp; Comment</h4>
            <p className="text-xs text-neutral-400 mt-1">
              Share your feedback with riders, Captains, and partners across West Bengal.
            </p>
          </div>

          {submittedSuccess && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-medium"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>Thank you! Your rating and comment are now live.</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Star Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white">
                Your Rating <span className="text-[#FFD600]">*</span>
              </span>
              <span className="text-xs font-semibold text-[#FFD600] tabular-nums">
                {activeStar > 0 ? `${activeStar} / 5 · ${STAR_LABELS[activeStar]}` : 'Select stars'}
              </span>
            </div>
            <div
              className="flex items-center gap-2"
              role="group"
              aria-label="Star rating from 1 to 5"
              onMouseLeave={() => setHoveredStar(0)}
            >
              {[1, 2, 3, 4, 5].map((value) => {
                const filled = value <= activeStar;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={`${value} ${value === 1 ? 'star' : 'stars'} — ${STAR_LABELS[value]}`}
                    aria-pressed={stars === value}
                    onMouseEnter={() => setHoveredStar(value)}
                    onClick={() => {
                      setStars(value);
                      if (errorMsg) setErrorMsg(null);
                      if (submittedSuccess) setSubmittedSuccess(false);
                    }}
                    className="w-11 h-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD600]"
                  >
                    <Star
                      className={`w-5 h-5 transition-colors ${
                        filled ? 'text-[#FFD600] fill-[#FFD600]' : 'text-neutral-500'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Name */}
          <div>
            <label htmlFor="ratingName" className="block text-sm font-semibold text-white mb-1.5">
              Your Name <span className="text-[#FFD600]">*</span>
            </label>
            <input
              id="ratingName"
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg(null);
                if (submittedSuccess) setSubmittedSuccess(false);
              }}
              placeholder="e.g., Arjun Mandal"
              className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#FFD600]"
            />
          </div>

          {/* Optional Role */}
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-white">
              Role <span className="text-xs font-normal text-neutral-400">(optional)</span>
            </span>
            <div className="grid grid-cols-3 gap-2">
              {ROLE_OPTIONS.map((option) => {
                const selected = role === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRole(selected ? '' : option)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#FFD600] border-[#FFD600] text-[#111111]'
                        : 'bg-[#111111] border-white/15 text-neutral-300 hover:border-white/35'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Comment */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="ratingComment" className="block text-sm font-semibold text-white">
                Comment / Review <span className="text-[#FFD600]">*</span>
              </label>
              <span className="text-xs text-neutral-500 tabular-nums">{comment.length}/500</span>
            </div>
            <textarea
              id="ratingComment"
              rows={3}
              required
              maxLength={500}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (errorMsg) setErrorMsg(null);
                if (submittedSuccess) setSubmittedSuccess(false);
              }}
              placeholder="Tell us about your ride, booking experience, or support..."
              className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white placeholder:text-neutral-500 resize-y focus:outline-none focus:ring-2 focus:ring-[#FFD600]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A1A1A] focus-visible:ring-[#FFD600]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Submitting...
              </>
            ) : (
              'Submit Rating & Comment'
            )}
          </button>
        </form>

        {/* Right: Live Recent Reviews */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h4 className="font-display text-lg font-bold text-white inline-flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#FFD600]" />
              Recent Reviews
            </h4>
            {!loadingReviews && reviews.length > 0 && (
              <span className="text-xs font-medium text-neutral-400 tabular-nums">
                Showing latest {reviews.length}
              </span>
            )}
          </div>

          {loadingReviews ? (
            <div className="rounded-3xl bg-[#1A1A1A] border border-white/10 p-10 flex items-center justify-center gap-2.5 text-sm text-neutral-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#FFD600]" />
              Loading live reviews...
            </div>
          ) : reviews.length === 0 ? (
            <div className="rounded-3xl bg-[#1A1A1A] border border-white/10 p-10 text-center space-y-2">
              <div className="w-11 h-11 rounded-2xl bg-white/5 text-[#FFD600] flex items-center justify-center mx-auto">
                <Star className="w-5 h-5" />
              </div>
              <p className="font-display text-base font-bold text-white">No ratings yet</p>
              <p className="text-xs text-neutral-400 max-w-sm mx-auto leading-relaxed">
                Be the first Rider, Captain, or Distributor to share your experience with Hepi Terabel.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {reviews.map((review) => (
                <article
                  key={review.id}
                  className="rounded-2xl bg-[#1A1A1A] border border-white/10 p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h5 className="font-display text-sm font-bold text-white">{review.name}</h5>
                      {review.role && (
                        <span className="px-2 py-0.5 rounded-md bg-white/10 text-[#FFD600] text-[11px] font-bold">
                          {review.role}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`${review.stars} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= review.stars
                                ? 'text-[#FFD600] fill-[#FFD600]'
                                : 'text-neutral-600'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] text-neutral-500 tabular-nums">
                        {formatReviewDate(review.createdAt)}
                      </span>
                    </div>
                  </div>

                  {review.comment && (
                    <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">
                      {review.comment}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
