import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banknote, CreditCard, Loader2 } from 'lucide-react';
import Logo from '../components/Logo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useI18n } from '../i18n/I18nContext';
import { getLenis } from '../hooks/useLenis';
import { submitReservation, fetchServices, initiatePayment, chooseCash, getPaymentAvailability, getPaymentStatus } from '../lib/api';
import { validateReservation, MAX_PEOPLE } from '../lib/validate';
import PaymentForm from '../components/PaymentForm';

const TIME_SLOTS = ['08:00', '10:00', '14:00', '16:00'];
const PAYMENT_POLL_INTERVAL_MS = 2000;
const PAYMENT_POLL_TIMEOUT_MS = 60000;

// Canonical backend service names, ordered so the priced catalogue opens
// first. The form is usable before `/api/services` responds (or if it fails).
const SERVICE_ORDER = ['Excursions', 'Surf Retreats', 'Surf Lessons', 'Quad Trips', 'Boat Trips', 'Surf Hostel'];

const FALLBACK_ENTRIES = [
  { service: 'Excursions', option: 'Agadir Tour', note: 'Kasbah viewpoint, harbour, souk, marina, argan oil', priceMad: 300, times: ['10:00', '15:00'], requiresTime: true },
  { service: 'Excursions', option: 'Paradise Valley', note: 'Half-day, local villages, oasis, walking', priceMad: 500, times: ['09:10'], requiresTime: true },
  { service: 'Excursions', option: 'Crocoparc', note: 'Crocodiles, anacondas, botanical gardens', priceMad: 400, times: ['10:00', '14:00'], requiresTime: true },
  { service: 'Excursions', option: 'Mini Sahara 4×4', note: '4×4 safari, lunch, sand dunes, wild beach', priceMad: 600, times: ['08:00'], requiresTime: true },
  { service: 'Excursions', option: 'Boat Trip', note: 'Fishing, lunch, drinks, music', priceMad: 600, times: ['09:00'], requiresTime: true },
  { service: 'Excursions', option: 'Sunset Barbecue', note: 'Camel ride at sunset, dinner in the tent', priceMad: 600, times: ['16:30'], requiresTime: true },
  { service: 'Excursions', option: 'Marrakech Day Trip', note: 'Jamaa Lfena, market, mosque, gardens, free time', priceMad: 600, times: ['07:00'], requiresTime: true },
  { service: 'Excursions', option: 'Hot Air Ballooning', note: 'Sunrise panorama, breakfast in a Berber tent', priceMad: 2500, times: ['04:15'], requiresTime: true },
  { service: 'Excursions', option: 'Essaouira', note: 'Old medina, artisans, harbour, Scala (Mon/Wed/Fri)', priceMad: 500, times: ['08:15'], requiresTime: true },
  { service: 'Excursions', option: 'Camel Riding', note: 'Two hours with souvenir photos', priceMad: 400, times: ['10:00', '12:00', '14:00', '16:00'], requiresTime: true },
  { service: 'Excursions', option: 'Buggy & Quad', note: 'Half-day buggy (2 people) or quad, drinks and photos', priceMad: 450, times: ['09:00', '14:00'], requiresTime: true },
  { service: 'Excursions', option: 'Goats on the Argan Tree', note: 'Argan villages, photo stop', priceMad: 450, times: ['08:30'], requiresTime: true },
  { service: 'Excursions', option: 'Taroudant-Tiout', note: 'Old city, souk medina, lunch, Ali Baba kasbah, oasis', priceMad: 600, times: ['08:00'], requiresTime: true },
  { service: 'Surf Retreats', option: '3-Day Blissful Retreat', note: 'Daily lessons, meals, stay & surf transfers — per person; Bonus 1-day trip', priceMad: null, times: null, requiresTime: false },
  { service: 'Surf Retreats', option: '7-Day Blissful Retreat', note: 'Daily lessons, meals, stay & surf transfers — per person; Bonus 1-day trip', priceMad: null, times: null, requiresTime: false },
  { service: 'Surf Retreats', option: '10-Day Blissful Retreat', note: 'Daily lessons, meals, stay & surf transfers — per person; Bonus 2-day trip', priceMad: null, times: null, requiresTime: false },
];

function flattenServices(data) {
  if (!Array.isArray(data)) return null;
  const entries = [];
  const ordered = [
    ...SERVICE_ORDER.map((name) => data.find((svc) => svc?.name === name)).filter(Boolean),
    ...data.filter((svc) => !SERVICE_ORDER.includes(svc?.name)),
  ];

  for (const parent of ordered) {
    const requiresTime = Boolean(parent.requiresTime);
    for (const option of parent.options || []) {
      entries.push({
        service: parent.name,
        option: option.name,
        note: option.note,
        priceMad: option.priceMad ?? null,
        times: Array.isArray(option.times) && option.times.length > 0 ? option.times : null,
        requiresTime,
      });
    }
  }

  return entries.length > 0 ? entries : null;
}

function clampIndex(value, max) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 && n <= max ? n : 0;
}

function findRequestedOption(services, params) {
  const service = params.get('category') === 'retreat' ? 'surf retreats' : params.get('service')?.toLowerCase();
  const option = params.get('option');
  if (option) {
    return services.findIndex((entry) => entry.service.toLowerCase() === service && entry.option === option);
  }

  const defaultOption = FALLBACK_ENTRIES.find((entry) => entry.service.toLowerCase() === service);
  const fallback = defaultOption || FALLBACK_ENTRIES[clampIndex(service, FALLBACK_ENTRIES.length - 1)];
  const fallbackIndex = services.findIndex((entry) =>
    entry.service === fallback.service && entry.option === fallback.option
  );
  const requested = services.findIndex((entry) => entry.service.toLowerCase() === service);
  if (requested >= 0 || SERVICE_ORDER.some((name) => name.toLowerCase() === service)) {
    return defaultOption && fallbackIndex >= 0 ? fallbackIndex : requested;
  }
  return Math.max(0, fallbackIndex);
}

function todayISO() {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

function formatMad(value) {
  const amount = Number(value);
  const formatted = Number.isFinite(amount)
    ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount)
    : String(value ?? '');
  return `${formatted} MAD`;
}

export default function Reservation() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const [services, setServices] = useState(FALLBACK_ENTRIES);
  const requestedDate = params.get('date') || '';
  const [pickedOption, setPickedOption] = useState(null);
  const paymentReturn = ['success', 'error'].includes(params.get('payment'));
  const [status, setStatus] = useState(paymentReturn ? 'confirming' : 'idle');
  const [cardAvailable, setCardAvailable] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [serverMessage, setServerMessage] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [people, setPeople] = useState(() => {
    const requested = Number.parseInt(params.get('people') || '', 10);
    return Number.isFinite(requested) && requested >= 1 && requested <= MAX_PEOPLE
      ? String(requested)
      : '1';
  });
  const [selectedTime, setSelectedTime] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [paymentData, setPaymentData] = useState(null);
  const [booking, setBooking] = useState(null);
  const [outcome, setOutcome] = useState(null);
  const [paymentFailure, setPaymentFailure] = useState(null);

  const mountedRef = useRef(true);
  const pollTimerRef = useRef(null);

  useEffect(() => {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { immediate: true });
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getPaymentAvailability().then((data) => {
      if (active) setCardAvailable(data.enabled === true);
    }).catch(() => {});
    fetchServices()
      .then((data) => {
        const flattened = flattenServices(data);
        if (active && flattened) setServices(flattened);
      })
      .catch(() => {});

    return () => { active = false; };
  }, []);

  const pickService = (i) => {
    setPickedOption(services[i]);
    setSelectedTime('');
    clearFieldError('time');
  };

  const selection = pickedOption
    ? services.findIndex((entry) => entry.service === pickedOption.service && entry.option === pickedOption.option)
    : findRequestedOption(services, params);
  const selectedEntry = services[selection];
  const isActivity = Boolean(selectedEntry?.requiresTime);
  const unitPrice = selectedEntry?.priceMad;
  const hasPrice = unitPrice !== null && unitPrice !== undefined && Number.isFinite(Number(unitPrice));
  const peopleCount = Number.parseInt(people, 10);
  const safePeople = Number.isFinite(peopleCount) && peopleCount > 0 ? peopleCount : 1;
  const totalPrice = hasPrice ? Number(unitPrice) * safePeople : null;
  const optionTimes = selectedEntry?.times;
  const timeSlots = Array.isArray(optionTimes) && optionTimes.length > 0
    ? [...optionTimes].map(String).sort()
    : TIME_SLOTS;
  // Price-on-request options cannot be paid online: fall back to pay on arrival.
  const effectivePaymentMethod = hasPrice && cardAvailable ? paymentMethod : 'arrival';

  const clearFieldError = (fieldName) => {
    setFieldErrors((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEntry) return;

    const raw = Object.fromEntries(new FormData(e.target).entries());

    if (isActivity && !timeSlots.includes(raw.time)) {
      setFieldErrors({ time: 'required' });
      setSubmitError(null);
      return;
    }

    const errors = validateReservation(raw);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setSubmitError(null);
      return;
    }

    const payload = {
      service: selectedEntry.service,
      option: selectedEntry.option,
      date: raw.date,
      time: isActivity ? raw.time : null,
      people: raw.people,
      name: raw.name,
      email: raw.email,
      message: raw.message || '',
      paymentMethod: effectivePaymentMethod === 'arrival' ? 'CASH' : 'CARD',
    };

    setFirstName((raw.name || '').toString().split(' ')[0]);
    setStatus('sending');
    setSubmitError(null);
    setServerMessage(null);
    setPaymentFailure(null);
    setOutcome(null);
    try {
      const { booking: created } = await submitReservation(payload);
      const checkout = { id: created.id, email: payload.email, accessToken: created.paymentAccessToken };
      setBooking(checkout);

      if (effectivePaymentMethod === 'arrival') {
        setOutcome('arrival');
        setStatus('done');
        return;
      }

      try {
        // Try to initiate payment. If it fails (e.g. priced on request),
        // we still show the success message for the booking.
        const payment = await initiatePayment(checkout.id, checkout.email, checkout.accessToken);
        try { sessionStorage.setItem('ziggiz-payment', JSON.stringify(checkout)); } catch { /* Storage can be disabled. */ }
        setPaymentData(payment);
        setStatus('payment');
      } catch (payErr) {
        console.warn('Payment initiation failed, proceeding to success:', payErr);
        setOutcome('contact');
        setStatus('done');
      }
    } catch (err) {
      setStatus('idle');
      setSubmitError(err?.code || 'http');
      setServerMessage(err?.message || null);
    }
  };

  // Never trust the browser result: YouCan Pay's signed webhook is what moves
  // the payment to PAID and the booking to CONFIRMED, so poll the backend.
  const confirmPayment = useCallback(async (booking) => {
    if (!booking?.id || !booking?.accessToken) {
      setOutcome('pending-confirmation');
      setStatus('done');
      return;
    }

    setStatus('confirming');
    const startedAt = Date.now();

    while (mountedRef.current && Date.now() - startedAt < PAYMENT_POLL_TIMEOUT_MS) {
      try {
        const payment = await getPaymentStatus(booking.id, booking.accessToken);
        if (!mountedRef.current) return;

        if (payment?.status === 'PAID') {
          try { sessionStorage.removeItem('ziggiz-payment'); } catch { /* Storage can be disabled. */ }
          setOutcome(payment.bookingStatus === 'CANCELLED' ? 'paid-cancelled' : 'paid');
          setStatus('done');
          return;
        }
        if (payment?.status === 'REFUNDED' || payment?.bookingStatus === 'CANCELLED') {
          setOutcome('cancelled');
          setStatus('done');
          return;
        }
        if (payment?.status === 'FAILED') {
          setPaymentFailure(payment?.failureReason || null);
          setOutcome('failed');
          setStatus('failed');
          return;
        }
      } catch {
        // Transient network/server errors: keep polling until the timeout.
      }

      await new Promise((resolve) => {
        pollTimerRef.current = window.setTimeout(resolve, PAYMENT_POLL_INTERVAL_MS);
      });
    }

    if (mountedRef.current) {
      setOutcome('pending-confirmation');
      setStatus('done');
    }
  }, []);

  useEffect(() => {
    if (!paymentReturn) return;
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem('ziggiz-payment')); } catch { /* Missing return context. */ }
    setBooking(saved);
    confirmPayment(saved);
  }, [paymentReturn, confirmPayment]);

  const handleRetryPayment = async () => {
    if (!booking?.id || !booking?.email) return;
    setStatus('retrying');
    setPaymentData(null);
    setPaymentFailure(null);
    setOutcome(null);
    try {
      const payment = await initiatePayment(booking.id, booking.email, booking.accessToken);
      setPaymentData(payment);
      setStatus('payment');
    } catch (payErr) {
      console.warn('Payment re-initiation failed:', payErr);
      setOutcome('contact');
      setStatus('done');
    }
  };

  const handlePayOnArrival = async () => {
    if (!booking) return;
    setPaymentData(null);
    setStatus('retrying');
    try {
      await chooseCash(booking.id, booking.email, booking.accessToken);
      try { sessionStorage.removeItem('ziggiz-payment'); } catch { /* Storage can be disabled. */ }
      setPaymentFailure(null);
      setOutcome('arrival');
      setStatus('done');
    } catch (err) {
      if (err.status === 409) {
        await confirmPayment(booking);
      } else {
        setPaymentFailure(err.message);
        setOutcome('failed');
        setStatus('failed');
      }
    }
  };

  const r = t.reservation;
  const isSummary = !['idle', 'sending', 'retrying'].includes(status);
  const doneTitle = outcome === 'cancelled' ? r.cancelledTitle : outcome === 'paid-cancelled' ? r.paidCancelledTitle : outcome === 'pending-confirmation' ? r.paymentUnverifiedTitle : outcome === 'paid'
      ? r.paymentPaidTitle || 'Payment confirmed'
      : outcome === 'failed'
        ? r.paymentFailedTitle || 'Payment failed'
        : r.doneTitle;

  const doneBody = outcome === 'cancelled' ? r.cancelledBody : outcome === 'paid-cancelled' ? r.paidCancelledBody : outcome === 'paid'
      ? r.paymentPaidBody || 'Your booking is confirmed — we look forward to seeing you!'
      : outcome === 'arrival'
        ? r.arrivalNote || 'Your spot is reserved. Please pay in cash when you arrive.'
        : outcome === 'contact'
          ? r.contactNote || 'Our team will contact you shortly to arrange payment.'
          : outcome === 'pending-confirmation'
            ? r.paymentUnverifiedBody
            : `${firstName ? `${r.doneThanks.replace('{name}', firstName)} ` : ''}${r.doneBody}`;
  const summaryTitle = status === 'confirming' ? (r.paymentConfirming || 'Confirming your payment…') : doneTitle;
  const asideHeading = isSummary ? [summaryTitle] : r.titleLines;

  return (
    <div className="min-h-svh bg-sand">
      <div className="grid lg:grid-cols-[0.82fr_1.18fr]">
        <aside className="flex flex-col justify-between border-b border-hairline bg-sand-deep p-6 sm:p-10 lg:sticky lg:top-0 lg:h-svh lg:border-b-0 lg:border-e lg:p-12">
          <header className="flex items-center justify-between gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-ink transition-opacity hover:opacity-65"
            >
              <span aria-hidden="true">&larr;</span>
              {r.back}
            </Link>
            <div className="flex items-center gap-3">
              <LanguageSwitcher />
              <div className="hidden sm:block">
                <Logo light={false} />
              </div>
            </div>
          </header>

          <div className="mt-10 max-w-md lg:mt-0">
            <p className="u-label">{r.asideEyebrow}</p>
            <h1 className={`mt-3 text-ink ${isSummary ? 'type-h2' : 'type-h1'}`}>
              {asideHeading.map((line) => (
                <span className="block" key={line}>
                  {line}
                </span>
              ))}
            </h1>
            <p className="body-copy mt-5 max-w-sm">{r.asideBody}</p>
            <ul className="mt-8 hidden space-y-3 border-t border-hairline pt-6 lg:block">
              {r.asidePoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm text-ink-soft">
                  <span aria-hidden="true" className="mt-2.5 h-px w-4 shrink-0 bg-ink/35" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-10 hidden items-end justify-between gap-4 border-t border-hairline pt-5 lg:flex">
            <p className="font-display text-2xl text-ink">{r.asideTitle}</p>
            <p className="text-end text-[0.65rem] uppercase leading-relaxed tracking-[0.16em] text-ink-soft">
              30°25′N
              <br />
              9°36′W
            </p>
          </div>
        </aside>

        <main className="px-5 py-9 sm:px-10 sm:py-12 lg:px-16 lg:py-14">
          <div className="mx-auto w-full max-w-xl">
            <div className="mb-8 flex items-center justify-between gap-4 border-b border-hairline pb-4">
              <p className="u-label">{r.eyebrow}</p>
              <span className="text-[0.65rem] uppercase tracking-[0.16em] text-ink-soft">
                Ziggiz · Taghazout
              </span>
            </div>

            {status === 'idle' || status === 'sending' ? (
              <form
                onSubmit={handleSubmit}
                onChange={(e) => clearFieldError(e.target.name)}
                noValidate
                className="flex flex-col gap-5"
              >
                  <div className="grid gap-4">
                    <Select
                      label={r.serviceLabel}
                      name="service"
                      value={selection}
                      onChange={(e) => pickService(Number(e.target.value))}
                      options={[
                        ...(selectedEntry ? [] : [{ value: -1, label: r.servicePlaceholder, disabled: true }]),
                        ...services.map((entry, i) => ({ value: i, label: `${entry.service} — ${entry.option}` })),
                      ]}
                    />
                    {selectedEntry?.note && (
                      <p className="-mt-2 text-xs leading-relaxed text-ink-soft">{selectedEntry.note}</p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      label={r.dateLabel}
                      name="date"
                      type="date"
                      min={todayISO()}
                      defaultValue={requestedDate}
                      required
                      error={fieldErrors.date && r.errors[fieldErrors.date]}
                    />
                    <Field
                      label={r.peopleLabel}
                      name="people"
                      type="number"
                      min="1"
                      max={String(MAX_PEOPLE)}
                      value={people}
                      onChange={(e) => setPeople(e.target.value)}
                      required
                      error={fieldErrors.people && r.errors[fieldErrors.people]}
                    />
                  </div>

                  {isActivity && (
                    <Select
                      label={r.timeLabel}
                      name="time"
                      value={timeSlots.includes(selectedTime) ? selectedTime : ''}
                      onChange={(e) => {
                        setPickedOption(selectedEntry);
                        setSelectedTime(e.target.value);
                        clearFieldError('time');
                      }}
                      options={[{ value: '', label: r.timePlaceholder || 'Select a time' }, ...timeSlots.map((slot) => ({ value: slot, label: slot }))]}
                      error={fieldErrors.time && r.errors[fieldErrors.time]}
                    />
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      label={r.nameLabel}
                      name="name"
                      placeholder={r.namePlaceholder}
                      required
                      error={fieldErrors.name && r.errors[fieldErrors.name]}
                    />
                    <Field
                      label={r.emailLabel}
                      name="email"
                      type="email"
                      placeholder={r.emailPlaceholder}
                      required
                      error={fieldErrors.email && r.errors[fieldErrors.email]}
                    />
                  </div>

                  <Field
                    label={r.messageLabel}
                    name="message"
                    as="textarea"
                    rows={3}
                    placeholder={r.messagePlaceholder}
                  />

                  <div className="border-t border-hairline pt-4">
                    <span className="u-label">
                      {r.priceSummaryLabel || 'Price summary'}
                    </span>
                    {hasPrice ? (
                      <dl className="mt-3 flex flex-col gap-2">
                        <div className="flex items-baseline justify-between gap-3">
                          <dt className="text-sm text-ink-soft">{r.pricePerPerson || 'Price per person'}</dt>
                          <dd dir="ltr" className="font-display text-lg text-ink">
                            {formatMad(unitPrice)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 border-t border-hairline pt-3">
                          <dt className="text-sm text-ink-soft">
                            {safePeople === 1
                              ? r.totalForOne || 'Total for 1 person'
                              : (r.totalForPeople || 'Total for {count} people').replace('{count}', String(safePeople))}
                          </dt>
                          <dd dir="ltr" className="font-display text-2xl text-ink">
                            {formatMad(totalPrice)}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                        {r.priceOnRequest || 'Price on request — we\'ll contact you to arrange payment'}
                      </p>
                    )}
                  </div>

                  <PaymentMethodChoice
                    value={effectivePaymentMethod}
                    onChange={setPaymentMethod}
                    cardDisabled={!hasPrice || !cardAvailable}
                    labels={{
                      legend: r.paymentMethodLabel || 'Payment method',
                      card: r.methodCard || 'Pay online by card',
                      cardHint: r.methodCardHint || 'Secure card payment via YouCan Pay',
                      cardDisabledNote:
                        r.onlineUnavailableNote ||
                        'Online card payment isn\'t available for this option — pay on arrival',
                      arrival: r.methodArrival || 'Pay on arrival (cash)',
                      arrivalHint: r.methodArrivalHint || 'Reserve now, pay in cash when you arrive',
                    }}
                  />

                  <button
                    type="submit"
                    disabled={status === 'sending' || !selectedEntry}
                    className="btn btn-ink mt-1 w-full disabled:opacity-60"
                  >
                    {status === 'sending' ? r.submitting : r.submit}
                  </button>

                  {submitError && (
                    <div role="alert" className="flex flex-col items-start gap-3">
                      <p className="text-sm text-coral">
                        {serverMessage || r.errors[submitError] || r.errors.http}
                      </p>
                      <button
                        type="button"
                        onClick={() => { setSubmitError(null); setServerMessage(null); }}
                        className="btn btn-outline !px-5 !py-2.5"
                      >
                        {r.retry || 'Try again'}
                      </button>
                    </div>
                  )}
                </form>
              ) : status === 'payment' || status === 'confirming' || status === 'retrying' ? (
                <div className="border-t border-hairline pt-6">
                  {paymentData ? (
                    <PaymentForm
                      tokenId={paymentData.tokenId}
                      publicKey={paymentData.publicKey}
                      sandbox={paymentData.sandbox}
                      amountMad={paymentData.amountMad}
                      currency={paymentData.currency}
                      email={booking?.email}
                      bookingId={booking?.id}
                      onPaid={() => confirmPayment(booking)}
                      onCancel={handlePayOnArrival}
                    />
                  ) : (
                    <div className="flex items-center justify-center gap-3 py-8 text-sm text-ink-soft">
                      <Loader2 className="size-5 animate-spin text-ocean" />
                      {status === 'retrying'
                        ? r.paymentPreparing || 'Preparing secure payment…'
                        : r.paymentConfirming || 'Confirming your payment…'}
                    </div>
                  )}
                </div>
              ) : status === 'failed' ? (
                <div className="border-t border-hairline pt-6">
                  <h2 className="type-h2">{doneTitle}</h2>
                  <p className="body-copy mt-3">
                    {paymentFailure ||
                      r.paymentFailedBody ||
                      'Your card was not charged. You can try again or choose to pay on arrival.'}
                  </p>
                  <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={handleRetryPayment}
                      className="btn btn-ink"
                    >
                      <CreditCard className="size-4" aria-hidden="true" />
                      {r.paymentRetryButton || 'Try payment again'}
                    </button>
                    <button
                      type="button"
                      onClick={handlePayOnArrival}
                      className="btn btn-outline"
                    >
                      <Banknote className="size-4" aria-hidden="true" />
                      {r.payOnArrivalInstead || 'Pay on arrival instead'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border-t border-hairline pt-6">
                  <p className="u-label">{r.eyebrow}</p>
                  <h2 className="type-h2 mt-3">{doneTitle}</h2>
                  <p className="body-copy mt-3">{doneBody}</p>
                  <Link to="/" className="btn btn-ink mt-6">
                    {r.doneButton}
                  </Link>
                </div>
              )}
          </div>
        </main>
      </div>
    </div>
  );
}

const inputClasses =
  'mt-2 w-full rounded-none border border-hairline bg-foam px-3.5 py-3 text-base text-ink outline-none transition-colors placeholder:text-ink-soft/60 focus:border-ink [color-scheme:light]';

function PaymentMethodChoice({ value, onChange, labels, cardDisabled = false }) {
  const options = [
    {
      id: 'card',
      icon: CreditCard,
      label: labels.card,
      hint: cardDisabled ? labels.cardDisabledNote : labels.cardHint,
      disabled: cardDisabled,
    },
    { id: 'arrival', icon: Banknote, label: labels.arrival, hint: labels.arrivalHint },
  ];

  return (
    <fieldset>
      <legend className="u-label">{labels.legend}</legend>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {options.map(({ id, icon: Icon, label, hint, disabled }) => {
          const active = value === id;
          return (
            <label
              key={id}
              className={`flex items-start gap-3 border p-4 text-start transition-colors ${
                disabled
                  ? 'cursor-not-allowed border-hairline bg-sand-deep/60 opacity-60'
                  : active
                    ? 'cursor-pointer border-ink bg-foam'
                    : 'cursor-pointer border-hairline bg-foam hover:border-ink/40'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value={id}
                checked={active}
                disabled={disabled}
                onChange={() => onChange(id)}
                className="sr-only"
              />
              <span
                className={`mt-0.5 grid size-4 shrink-0 place-items-center border ${
                  active ? 'border-ink' : 'border-ink/35'
                }`}
                aria-hidden="true"
              >
                {active && <span className="size-2 bg-ink" />}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-medium text-ink">
                  <Icon className="size-4 text-ink-soft" aria-hidden="true" />
                  {label}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-ink-soft">{hint}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Field({ label, name, type = 'text', placeholder, as = 'input', rows, min, max, value, defaultValue, onChange, required, error }) {
  const Comp = as;
  return (
    <label className="block">
      <span className="u-label">{label}</span>
      <Comp
        name={name}
        type={as === 'input' ? type : undefined}
        rows={rows}
        min={min}
        max={max}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        aria-invalid={error ? true : undefined}
        className={`${inputClasses} ${error ? 'border-coral' : ''}`}
      />
      {error && (
        <span role="alert" className="mt-1.5 block text-xs text-coral">
          {error}
        </span>
      )}
    </label>
  );
}

function Select({ label, name, value, onChange, options, error }) {
  return (
    <label className="block">
      <span className="u-label">{label}</span>
      <select name={name} value={value} onChange={onChange} className={`${inputClasses} ${error ? 'border-coral' : ''}`}>
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="mt-1.5 block text-xs text-coral">
          {error}
        </span>
      )}
    </label>
  );
}
