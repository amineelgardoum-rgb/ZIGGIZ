const viteBase = import.meta.env ? import.meta.env.VITE_API_BASE : undefined;
const nodeBase = typeof process !== 'undefined' ? process.env?.VITE_API_BASE : undefined;

export const API_BASE = String(viteBase ?? nodeBase ?? '').replace(/\/$/, '');
const REQUEST_TIMEOUT_MS = 10000;

export class ApiError extends Error {
  constructor(code, message, status) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function request(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { ...options, signal: controller.signal });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);
      const message = errorBody?.error || errorBody?.message || `Request failed with status ${response.status}`;
      throw new ApiError('http', message, response.status);
    }

    return response.status === 204 ? null : await response.json();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') throw new ApiError('timeout', 'Request timed out');
    throw new ApiError('network', 'Unable to reach the server');
  } finally {
    clearTimeout(timer);
  }
}

export async function submitReservation(data) {
  const payload = {
    service: data.service,
    option: data.option,
    date: data.date,
    time: data.time || null,
    people: Number(data.people),
    name: data.name,
    email: data.email,
    message: data.message || '',
    paymentMethod: data.paymentMethod || 'CASH',
  };

  return request(`${API_BASE}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function getPaymentAvailability() {
  return request(`${API_BASE}/api/payments/availability`);
}

export async function initiatePayment(bookingId, email, accessToken) {
  return request(`${API_BASE}/api/payments/bookings/${bookingId}/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(accessToken && { 'X-Booking-Token': accessToken }) },
    body: JSON.stringify({ email }),
  });
}

export async function chooseCash(bookingId, email, accessToken) {
  return request(`${API_BASE}/api/payments/bookings/${bookingId}/cash`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(accessToken && { 'X-Booking-Token': accessToken }) },
    body: JSON.stringify({ email }),
  });
}

export async function getPaymentStatus(bookingId, accessToken) {
  return request(`${API_BASE}/api/payments/bookings/${bookingId}`, {
    headers: { 'X-Booking-Token': accessToken },
  });
}

export async function fetchServices() {
  return request(`${API_BASE}/api/services`);
}

export async function fetchReviews(after = 0, limit = 12) {
  return request(`${API_BASE}/api/reviews?after=${after}&limit=${limit}`);
}

export async function submitReview(data) {
  const payload = {
    name: data.name,
    email: data.email,
    quote: data.quote,
    role: data.role || '',
  };

  return request(`${API_BASE}/api/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
