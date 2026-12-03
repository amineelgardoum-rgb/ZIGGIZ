import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

let lastRequest = null;
let bookingToken;

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
  });
  req.on('end', () => {
    let body = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = raw;
    }
    bookingToken = req.headers['x-booking-token'];
    lastRequest = { method: req.method, url: req.url, body };

    if (req.method === 'POST' && req.url === '/api/bookings') {
      return send(res, 201, { ok: true, booking: { id: 7 } });
    }
    if (req.method === 'POST' && req.url === '/api/reviews') {
      return send(res, 201, { ok: true, review: { id: 3 } });
    }
    if (req.method === 'GET' && req.url === '/api/services') {
      return send(res, 200, [{ name: 'Excursions', options: [] }]);
    }
    if (req.method === 'GET' && req.url === '/api/reviews?after=0&limit=12') {
      return send(res, 200, []);
    }
    if (req.method === 'GET' && req.url === '/api/payments/availability') {
      return send(res, 200, { enabled: true });
    }
    if (req.method === 'POST' && req.url === '/api/payments/bookings/7/initiate') {
      return send(res, 200, { tokenId: 'token-1' });
    }
    if (req.method === 'GET' && req.url === '/api/payments/bookings/7') {
      return send(res, 200, { status: 'PAID' });
    }
    return send(res, 400, { error: 'bad request' });
  });
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
process.env.VITE_API_BASE = `http://127.0.0.1:${server.address().port}`;
const api = await import('../src/lib/api.js');

test('submitReservation sends the exact backend payload and returns the booking', async () => {
  const result = await api.submitReservation({
    service: 'Excursions',
    option: 'Agadir Tour',
    date: '2030-01-01',
    time: '10:00',
    people: '3',
    name: 'Alex',
    email: 'alex@example.com',
    message: 'Hi',
    paymentMethod: 'CARD',
  });

  assert.equal(result.booking.id, 7);
  assert.deepEqual(lastRequest, {
    method: 'POST',
    url: '/api/bookings',
    body: {
      service: 'Excursions',
      option: 'Agadir Tour',
      date: '2030-01-01',
      time: '10:00',
      people: 3,
      name: 'Alex',
      email: 'alex@example.com',
      message: 'Hi',
      paymentMethod: 'CARD',
    },
  });
});

test('read endpoints and payment helpers target the documented URLs', async () => {
  assert.deepEqual(await api.fetchServices(), [{ name: 'Excursions', options: [] }]);
  assert.deepEqual(await api.fetchReviews(), []);
  assert.deepEqual(await api.getPaymentAvailability(), { enabled: true });

  const initiate = await api.initiatePayment(7, 'alex@example.com');
  assert.equal(initiate.tokenId, 'token-1');
  assert.deepEqual(lastRequest.body, { email: 'alex@example.com' });

  await api.initiatePayment(7, 'alex@example.com', 'guest-token');
  assert.equal(bookingToken, 'guest-token');
  const status = await api.getPaymentStatus(7, 'guest-token');
  assert.equal(bookingToken, 'guest-token');
  assert.equal(lastRequest.url, '/api/payments/bookings/7');

  assert.equal(status.status, 'PAID');
});

test('submitReview sends the moderation payload', async () => {
  const result = await api.submitReview({
    name: 'Alex',
    email: 'alex@example.com',
    quote: 'A great week of surfing.',
    role: 'Guest',
  });

  assert.equal(result.review.id, 3);
  assert.deepEqual(lastRequest.body, {
    name: 'Alex',
    email: 'alex@example.com',
    quote: 'A great week of surfing.',
    role: 'Guest',
  });
});

test('HTTP errors become ApiError with the server message and status', async () => {
  await assert.rejects(api.getPaymentStatus(999, 'guest-token'), (err) => {
    assert.equal(err.name, 'ApiError');
    assert.equal(err.code, 'http');
    assert.equal(err.status, 400);
    assert.equal(err.message, 'bad request');
    return true;
  });
});

test('a closed server becomes a network ApiError', async () => {
  await new Promise((resolve) => server.close(resolve));

  await assert.rejects(api.fetchServices(), (err) => {
    assert.equal(err.name, 'ApiError');
    assert.equal(err.code, 'network');
    return true;
  });
});
