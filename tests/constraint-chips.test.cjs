const test = require('node:test');
const assert = require('node:assert/strict');
const { createChipStore } = require('../constraint_chips.js');

test('chip edit updates constraint and prefixes next query', () => {
  const store = createChipStore();
  store.applyMessage('tacos in Montrose under $40');
  assert.equal(store.getState().budget, '$40');
  assert.equal(store.getState().area, 'Montrose');

  store.setChip('budget', '$25');
  assert.equal(store.getState().budget, '$25');
  assert.match(store.formatQueryPrefix('best tacos'), /under \$25/);
});

test('chip remove clears constraint immediately', () => {
  const store = createChipStore();
  store.applyMessage('halal dinner in Midtown under $30 for 2');
  assert.equal(store.getState().dietary, 'Halal');
  assert.equal(store.getState().area, 'Midtown');

  store.removeChip('dietary');
  assert.equal(store.getState().dietary, null);
  assert.equal(store.getState().dietaryLocked, false);
  assert.doesNotMatch(store.formatQueryPrefix('dinner spots'), /halal/i);
});

test('topic change clears casual constraints including casual gluten-free', () => {
  const store = createChipStore();
  store.applyMessage('gluten free pizza in Montrose under $35');
  assert.equal(store.getState().dietary, 'Gluten-free');
  assert.equal(store.getState().dietaryLocked, false);
  assert.equal(store.getState().area, 'Montrose');
  assert.equal(store.getState().budget, '$35');

  // Unrelated topic change -> casual constraints cleared
  store.applyMessage('late night bars downtown');
  assert.equal(store.getState().dietary, null);
  assert.equal(store.getState().budget, null);
  assert.equal(store.getState().area, 'Downtown');
});

test('explicit personal allergy persists across topic changes until removed', () => {
  const store = createChipStore();
  store.applyMessage('I have celiac disease, need gluten free pizza in Heights');
  assert.equal(store.getState().dietary, 'Gluten-free');
  assert.equal(store.getState().dietaryLocked, true);

  // Unrelated topic change -> casual area/budget cleared, celiac allergy PERSISTS
  store.applyMessage('late night bars downtown');
  assert.equal(store.getState().area, 'Downtown');
  assert.equal(store.getState().dietary, 'Gluten-free');
  assert.equal(store.getState().dietaryLocked, true);

  // User explicitly removes the chip -> cleared
  store.removeChip('dietary');
  assert.equal(store.getState().dietary, null);
  assert.equal(store.getState().dietaryLocked, false);
});
