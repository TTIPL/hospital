import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeMobileNumber, normalizePatientPhone } from './mobileNumber.js'

test('normalizes formatted international mobile numbers', () => {
  assert.equal(normalizeMobileNumber('+1 (415) 555-0132'), '+14155550132')
  assert.equal(normalizeMobileNumber('91 98765 43210'), '+919876543210')
})

test('rejects invalid mobile numbers', () => {
  for (const value of ['1234567', '+0123456789', '+1234567890123456', '555-CALL-NOW']) {
    assert.throws(() => normalizeMobileNumber(value), { status: 400 })
  }
})

test('accepts patient phone numbers containing exactly 10 digits', () => {
  assert.equal(normalizePatientPhone('9876543210'), '9876543210')
})

test('rejects country codes, non-digits, and incorrect patient phone lengths', () => {
  for (const value of ['+919876543210', '919876543210', '98765 43210', '98765abc10', '987654321', '98765432100']) {
    assert.throws(() => normalizePatientPhone(value), { status: 400 })
  }
})
