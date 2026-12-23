const test = require('node:test');
const assert = require('node:assert/strict');
const { calcNorm, calcWater, sumEntries } = require('./calc.js');

const man = { sex: 'male', age: 30, height: 180, weight: 80, activity: 1.55, goal: 'keep' };

test('норма для мужчины', () => {
  const norm = calcNorm(man);
  assert.equal(norm.bmr, 1780);
  assert.equal(norm.kcal, 2759);
});

test('норма для женщины с целью снизить вес', () => {
  const norm = calcNorm({ sex: 'female', age: 30, height: 165, weight: 60, activity: 1.375, goal: 'lose' });
  assert.equal(norm.bmr, 1320);
  assert.equal(norm.kcal, 1543);
  assert.equal(norm.raisedToMin, false);
});

test('норма не опускается ниже минимума', () => {
  const norm = calcNorm({ sex: 'female', age: 70, height: 150, weight: 45, activity: 1.2, goal: 'lose' });
  assert.equal(norm.kcal, 1200);
  assert.equal(norm.raisedToMin, true);
});

test('норма воды зависит от веса и активности', () => {
  assert.equal(calcWater({ weight: 80, activity: 1.2 }), 2400);
  assert.equal(calcWater({ weight: 80, activity: 1.55 }), 2800);
  assert.equal(calcWater({ weight: 80, activity: 1.9 }), 3200);
});

test('норма воды остаётся в пределах 1,5–4 л', () => {
  assert.equal(calcWater({ weight: 35, activity: 1.2 }), 1500);
  assert.equal(calcWater({ weight: 250, activity: 1.9 }), 4000);
});

test('сумма учитывает размер порций', () => {
  const total = sumEntries([
    { grams: 200, kcal: 110, protein: 4, fat: 1, carbs: 21 },
    { grams: 50, kcal: 100, protein: 10, fat: 2, carbs: 0 },
  ]);
  assert.deepEqual(total, { kcal: 270, protein: 13, fat: 3, carbs: 42 });
});
