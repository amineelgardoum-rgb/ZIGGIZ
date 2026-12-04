import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { fetchReviews, submitReview } from '../lib/api';
import { RiseGroup, RiseItem } from './RevealText';

const PAGE_SIZE = 6;

export default function Guestbook() {
  const { t } = useI18n();
  const p = t.place.house;
  const r = t.testimonials;

  const [reviews, setReviews] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', role: '', quote: '' });
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchReviews(0, PAGE_SIZE)
      .then((page) => {
        if (!cancelled && page.length) setReviews(page);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const quotes = (reviews || r.quotes).slice(0, 3).map((q) => ({
    quote: q.quote,
    name: q.authorName || q.name,
    role: q.authorRole || q.role || '',
  }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('sending');
    setError(null);
    try {
      await submitReview(form);
      setStatus('idle');
      setSuccess(true);
      setForm({ name: '', email: '', role: '', quote: '' });
      setShowForm(false);
    } catch (err) {
      setStatus('idle');
      setError(err?.message || 'Something went wrong');
    }
  };

  return (
    <div className="mt-12 border-t border-hairline pt-8 lg:mt-16">
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-3">
          <p className="u-label">{p.guestbook}</p>
          {!showForm && !success && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="link-draw mt-3 inline-block text-sm text-ink"
            >
              {p.leaveNote}
            </button>
          )}
          {success && (
            <p role="status" className="mt-3 text-sm text-ink-soft">
              {r.reviewSubmitted}
            </p>
          )}
        </div>

        <div className="lg:col-span-9">
          <RiseGroup as="ul" className="grid gap-8 sm:grid-cols-3" stagger={0.07}>
            {quotes.map((q) => (
              <RiseItem as="li" key={`${q.name}-${q.quote.slice(0, 12)}`}>
                <p className="font-display text-[1.25rem] leading-snug text-ink">&ldquo;{q.quote}&rdquo;</p>
                <p className="mt-3 text-[0.8125rem] uppercase tracking-[0.1em] text-ink-soft">
                  {q.name}
                  {q.role ? ` · ${q.role}` : ''}
                </p>
              </RiseItem>
            ))}
          </RiseGroup>

          {showForm && (
            <form onSubmit={handleSubmit} className="mt-10 border-t border-hairline pt-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <label className="block">
                  <span className="u-label">{r.formName}</span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-2 w-full border-0 border-b border-ink/25 bg-transparent pb-2 text-ink focus:border-ink focus:outline-none focus-visible:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="u-label">{r.formEmail}</span>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-2 w-full border-0 border-b border-ink/25 bg-transparent pb-2 text-ink focus:border-ink focus:outline-none focus-visible:outline-none"
                  />
                </label>
              </div>
              <label className="mt-6 block">
                <span className="u-label">{r.formRole}</span>
                <input
                  type="text"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="mt-2 w-full border-0 border-b border-ink/25 bg-transparent pb-2 text-ink focus:border-ink focus:outline-none focus-visible:outline-none"
                />
              </label>
              <label className="mt-6 block">
                <span className="u-label">{r.formQuote}</span>
                <textarea
                  required
                  rows={3}
                  value={form.quote}
                  onChange={(e) => setForm({ ...form, quote: e.target.value })}
                  placeholder={r.formQuotePlaceholder}
                  className="mt-2 w-full resize-none border-0 border-b border-ink/25 bg-transparent pb-2 text-ink placeholder:text-ink-soft/70 focus:border-ink focus:outline-none focus-visible:outline-none"
                />
              </label>

              {error && (
                <p role="alert" className="mt-4 text-sm text-coral">
                  {error}
                </p>
              )}

              <div className="mt-6 flex items-center gap-5">
                <button type="submit" disabled={status === 'sending'} className="btn btn-ink">
                  {status === 'sending' ? r.formSending : r.formSubmit}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setError(null);
                  }}
                  className="link-draw text-sm text-ink-soft"
                >
                  {r.formCancel}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
