import test from 'node:test'; import assert from 'node:assert/strict'; import * as R from '../src/velo/rules.js';
test('Find My leaves parts', () => { const bag = [R.phone(0), R.phone(6)]; assert.equal(R.worth(bag), 470); assert.equal(R.worth(R.bricked(bag)), 10); });
test('the police can be outrun with boost, but not by pedalling with a bag full', () => { assert.ok(R.policeSpeed(1) < R.TOP.boost); assert.ok(R.policeSpeed(9) < R.TOP.boost); assert.ok(R.policeSpeed(3) > R.TOP.assist); });
test('every line can be reached with any number', () => { for (const n of [0, .5, 7, 12345.6]) { assert.ok(R.phone(n).name); assert.ok(R.victim('call', n)); assert.ok(R.victim('talk', n)); assert.ok(R.fence('Frith Street', n)); assert.match(R.caseClosed(n).note, /\d{6}$/); } });
