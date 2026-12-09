import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeMobileNumber } from './mobileNumber.js'

test('normalizes formatted international mobile numbers', () => {
  assert.equal(normalizeMobileNumber('+1 (415) 555-0132'), '+14155550132')
  assert.equal(normalizeMobileNumber('91 98765 43210'), '+919876543210')
})

test('rejects invalid mobile numbers', () => {
  for (const value of ['1234567', '+0123456789', '+1234567890123456', '555-CALL-NOW']) {
    assert.throws(() => normalizeMobileNumber(value), { status: 400 })
  }
})
