import test from 'node:test'
import assert from 'node:assert/strict'
import { WALLET } from '../src/views/support.js'

/** The checksum of a Bitcoin address, which a mistyped letter breaks (BIP 173). */
function isAddress (address) {
  const letters = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
  const [prefix, data] = address.split('1')
  const codes = [...prefix].map(c => c.charCodeAt(0))
  const values = [...codes.map(c => c >> 5), 0, ...codes.map(c => c & 31), ...[...data].map(c => letters.indexOf(c))]
  const left = values.reduce((sum, value) => {
    const top = sum >>> 25
    const steps = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
    return steps.reduce((all, step, i) => ((top >> i) & 1 ? all ^ step : all), ((sum & 0x1ffffff) << 5) ^ value)
  }, 1)
  return left === 1
}

test('the address for donations has no mistyped letter', () => {
  assert.ok(isAddress(WALLET))
  assert.ok(!isAddress(WALLET.replace('jw7', 'jv7')))
})
