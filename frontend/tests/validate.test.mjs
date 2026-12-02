import test from 'node:test';
import assert from 'node:assert/strict';
import { validateReservation, MAX_PEOPLE } from '../src/lib/validate.js';

function iso(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function values(overrides = {}) {
  return {
    name: 'Alex Rivera',
    email: 'alex@example.com',
    date: iso(1),
    people: '2',
    ...overrides,
  };
}

test('a complete future reservation is valid', () => {
  assert.deepEqual(validateReservation(values()), {});
});

test('name and email are required and validated', () => {
  assert.equal(validateReservation(values({ name: ' ' })).name, 'required');
  assert.equal(validateReservation(values({ name: 'A' })).name, 'nameTooShort');
  assert.equal(validateReservation(values({ email: '' })).email, 'required');
  assert.equal(validateReservation(values({ email: 'not-an-email' })).email, 'emailInvalid');
});

test('past dates and impossible calendar dates are rejected', () => {
  assert.equal(validateReservation(values({ date: iso(-1) })).date, 'datePast');
  assert.equal(validateReservation(values({ date: '2026-02-31' })).date, 'dateInvalid');
  assert.equal(validateReservation(values({ date: 'not-a-date' })).date, 'dateInvalid');
});

test('people must be a whole number between 1 and the backend maximum', () => {
  assert.equal(validateReservation(values({ people: '0' })).people, 'peopleInvalid');
  assert.equal(validateReservation(values({ people: '1.5' })).people, 'peopleInvalid');
  assert.equal(validateReservation(values({ people: 'abc' })).people, 'peopleInvalid');
  assert.equal(validateReservation(values({ people: String(MAX_PEOPLE + 1) })).people, 'peopleTooMany');
  assert.deepEqual(validateReservation(values({ people: String(MAX_PEOPLE) })), {});
});
