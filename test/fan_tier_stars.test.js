'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadAll } = require('./helpers');

test('tier_look_stars_by_band', () => {
  const G = loadAll(), FD = G.FD;
  const L = i => { const x = FD.tierLook(i); return x.band + x.n; };
  assert.strictEqual(FD.TIERS.map((t, i) => L(i)).join(' '),
    'b01 b02 b11 b12 b21 b22 b31 b32 apex3 star1 star2 star3 star4 star5');
});
