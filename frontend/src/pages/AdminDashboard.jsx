import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, LogOut, Check, Clock, X, Trash2, Eye, EyeOff, Star } from 'lucide-react';
import Logo from '../components/Logo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { Eyebrow } from '../components/UI';
import { StackedLines } from '../components/RevealText';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../lib/api';

const PAGE_SIZE = 50;

const STATUS_COLORS = {
  PENDING: 'bg-sun/15 text-clay',
  CONFIRMED: 'bg-ocean/10 text-ocean',
  CANCELLED: 'bg-coral/10 text-coral',
};

const STATUS_ICONS = {
  PENDING: Clock,
  CONFIRMED: Check,
  CANCELLED: X,
};

export default function AdminDashboard() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nextId, setNextId] = useState({ bookings: null, reviews: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const authHeaders = { Authorization: `Bearer ${token}` };

  // A stale/expired token must not leave the dashboard in a broken state.
  const authFetch = async (url, options = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: { ...authHeaders, ...(options.headers || {}) },
    });
    if (res.status === 401) {
      logout();
      navigate('/signin', { replace: true });
      throw new Error('Session expired');
    }
    return res;
  };

  const fetchPage = async (section, after = 0) => {
    const path = section === 'reviews' ? 'reviews/all' : 'bookings';
    const setRows = section === 'reviews' ? setReviews : setBookings;
    try {
      const res = await authFetch(`${API_BASE}/api/${path}?limit=${PAGE_SIZE}&after=${after}`);
      if (!res.ok) throw new Error(`Failed to load ${section}`);
      const page = await res.json();
      setRows((rows) => after === 0 ? page : [...rows, ...page]);
      setNextId((ids) => ({ ...ids, [section]: page.length === PAGE_SIZE ? page.at(-1).id : null }));
    } catch (err) {
      setError(err.message);
    }
  };

  const loadMore = async () => {
    setLoadingMore(true);
    await fetchPage(tab, nextId[tab]);
    setLoadingMore(false);
  };

  useEffect(() => {
    Promise.all([fetchPage('bookings'), fetchPage('reviews')]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateBookingStatus = async (id, status) => {
    try {
      const res = await authFetch(`${API_BASE}/api/bookings/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update');
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteBooking = async (id) => {
    if (!confirm('Delete this booking?')) return;
    try {
      const res = await authFetch(`${API_BASE}/api/bookings/${id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Failed to delete');
      setBookings((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const approveReview = async (id) => {
    try {
      const res = await authFetch(`${API_BASE}/api/reviews/${id}/approve`, {
        method: 'PATCH',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error('Failed to approve');
      setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, displayed: true } : r)));
    } catch (err) {
      setError(err.message);
    }
  };

  const rejectReview = async (id) => {
    try {
      const res = await authFetch(`${API_BASE}/api/reviews/${id}/reject`, {
        method: 'PATCH',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error('Failed to reject');
      setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, displayed: false } : r)));
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteReview = async (id) => {
    if (!confirm('Delete this review?')) return;
    try {
      const res = await authFetch(`${API_BASE}/api/reviews/${id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!res.ok) throw new Error('Failed to delete');
      setReviews((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/signin');
  };

  const pendingReviews = reviews.filter((r) => !r.displayed);
  const approvedReviews = reviews.filter((r) => r.displayed);

  return (
    <div className="min-h-svh bg-sand p-2 sm:p-3">
      <div className="min-h-[calc(100svh-1rem)] overflow-hidden rounded-[2rem] bg-sand-deep">
        <header className="relative overflow-hidden bg-ocean-deep px-6 py-6 text-foam sm:px-10 sm:py-8">
          <div className="pointer-events-none absolute inset-0 pattern-zellige opacity-25" aria-hidden="true" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Eyebrow tone="light">Admin Dashboard</Eyebrow>
              <StackedLines
                lines={['Reservations', 'desk']}
                className="mt-3 font-display text-4xl font-medium leading-[0.95] tracking-tight text-foam sm:text-5xl"
              />
              <p className="mt-2 text-sm text-foam/65">Welcome back, {user?.fullName || 'Admin'}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/"
                className="flex items-center gap-2 rounded-full border border-foam/20 bg-foam/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-foam backdrop-blur transition-colors hover:bg-foam/20"
              >
                <ArrowLeft className="size-4 rtl:-scale-x-100" />
                Home
              </Link>
              <LanguageSwitcher />
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-full border border-foam/20 bg-foam/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-foam backdrop-blur transition-colors hover:bg-foam/20"
              >
                <LogOut className="size-4" />
                Logout
              </button>
              <div className="hidden sm:block">
                <Logo />
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-10 sm:py-10">
          <div className="mx-auto w-full max-w-5xl">
            <div className="flex flex-wrap gap-2">
              {['bookings', 'reviews'].map((tabName) => (
                <button
                  key={tabName}
                  onClick={() => setTab(tabName)}
                  className={`rounded-full px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                    tab === tabName
                      ? 'bg-ocean-deep text-foam'
                      : 'border border-hairline bg-foam text-ink-soft hover:border-ocean hover:text-ocean'
                  }`}
                >
                  {tabName}
                  {tabName === 'reviews' && pendingReviews.length > 0 && (
                    <span className="ml-2 rounded-full bg-coral px-2 py-0.5 text-[0.65rem] text-foam">
                      {pendingReviews.length}{nextId.reviews != null ? '+' : ''}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {error && <p className="mt-4 text-center text-sm text-coral">{error}</p>}

            {loading ? (
              <p className="mt-8 text-center text-ink-soft">Loading...</p>
            ) : tab === 'bookings' ? (
              bookings.length === 0 ? (
                <p className="mt-8 text-center text-ink-soft">No reservations yet.</p>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 26, delay: 0.15 }}
                  className="mt-6 flex flex-col gap-3"
                >
                  {bookings.map((b) => {
                    const StatusIcon = STATUS_ICONS[b.status] || Clock;
                    return (
                      <div key={b.id} className="rounded-2xl border border-hairline bg-foam p-4 shadow-[0_18px_50px_-40px_rgba(11,59,58,0.55)] sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-ink">{b.customerName}</span>
                              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[b.status] || 'bg-sand-deep text-ink-soft'}`}>
                                <StatusIcon className="h-3 w-3" />
                                {b.status}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-ink-soft">{b.serviceName} — {b.optionName}</p>
                            <p className="mt-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-soft/70">
                              {b.paymentMethod === 'CARD' ? 'Card payment' : 'Cash on arrival'}
                            </p>
                            <p className="text-xs text-ink-soft/70">{b.date}{b.time ? ` at ${b.time}` : ''} · {b.people} {b.people === 1 ? 'person' : 'people'}</p>
                            <p className="text-xs text-ink-soft/70">{b.customerEmail}</p>
                            {b.message && <p className="mt-1 text-xs italic text-ink-soft">"{b.message}"</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            {b.status === 'PENDING' && (
                              <>
                                <button onClick={() => updateBookingStatus(b.id, 'CONFIRMED')} className="rounded-full bg-ocean/10 p-2 text-ocean transition-colors hover:bg-ocean/20" title="Confirm">
                                  <Check className="h-4 w-4" />
                                </button>
                                <button onClick={() => updateBookingStatus(b.id, 'CANCELLED')} className="rounded-full bg-coral/10 p-2 text-coral transition-colors hover:bg-coral/20" title="Cancel">
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            )}
                            <button onClick={() => deleteBooking(b.id)} className="rounded-full bg-sand-deep p-2 text-ink-soft transition-colors hover:bg-coral/10 hover:text-coral" title="Delete">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </motion.div>
              )
            ) : (
              <div className="mt-6 flex flex-col gap-6">
                {pendingReviews.length > 0 && (
                  <div>
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-clay">Pending approval ({pendingReviews.length}{nextId.reviews != null ? '+' : ''})</h3>
                    <div className="flex flex-col gap-3">
                      {pendingReviews.map((review) => (
                        <ReviewCard key={review.id} review={review} onApprove={approveReview} onReject={rejectReview} onDelete={deleteReview} />
                      ))}
                    </div>
                  </div>
                )}
                {approvedReviews.length > 0 && (
                  <div>
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-ocean">Approved ({approvedReviews.length}{nextId.reviews != null ? '+' : ''})</h3>
                    <div className="flex flex-col gap-3">
                      {approvedReviews.map((review) => (
                        <ReviewCard key={review.id} review={review} onApprove={approveReview} onReject={rejectReview} onDelete={deleteReview} />
                      ))}
                    </div>
                  </div>
                )}
                {reviews.length === 0 && <p className="text-center text-ink-soft">No reviews yet.</p>}
              </div>
            )}
            {nextId[tab] != null && (
              <button type="button" disabled={loadingMore} onClick={loadMore}
                className="mt-5 rounded-full border border-hairline bg-foam px-5 py-2 text-sm text-ink">
                {loadingMore ? 'Loading…' : `Load more ${tab}`}
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function ReviewCard({ review: r, onApprove, onReject, onDelete }) {
  return (
    <div className="rounded-2xl border border-hairline bg-foam p-4 shadow-[0_18px_50px_-40px_rgba(11,59,58,0.55)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-ink">{r.authorName}</span>
            {r.displayed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-ocean/10 px-2.5 py-0.5 text-xs font-medium text-ocean">
                <Eye className="h-3 w-3" />
                Visible
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-sun/15 px-2.5 py-0.5 text-xs font-medium text-clay">
                <EyeOff className="h-3 w-3" />
                Hidden
              </span>
            )}
          </div>
          {r.authorRole && <p className="mt-1 text-xs text-ink-soft">{r.authorRole}</p>}
          <div className="mt-1 flex items-center gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className={`h-3 w-3 ${i < r.rating ? 'fill-sun text-sun' : 'text-hairline'}`} />
            ))}
          </div>
          <p className="mt-2 text-sm italic text-ink-soft">"{r.quote}"</p>
        </div>
        <div className="flex items-center gap-2">
          {!r.displayed ? (
            <button onClick={() => onApprove(r.id)} className="rounded-full bg-ocean/10 p-2 text-ocean transition-colors hover:bg-ocean/20" title="Approve">
              <Eye className="h-4 w-4" />
            </button>
          ) : (
            <button onClick={() => onReject(r.id)} className="rounded-full bg-sun/15 p-2 text-clay transition-colors hover:bg-sun/25" title="Hide">
              <EyeOff className="h-4 w-4" />
            </button>
          )}
          <button onClick={() => onDelete(r.id)} className="rounded-full bg-sand-deep p-2 text-ink-soft transition-colors hover:bg-coral/10 hover:text-coral" title="Delete">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
