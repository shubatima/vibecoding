// Чистые расчёты без обращения к странице
const GOALS = { lose: 0.85, keep: 1, gain: 1.1 };
const MIN_KCAL = { female: 1200, male: 1500 };

// Формула Миффлина — Сан-Жеора
function calcNorm({ sex, age, height, weight, activity, goal }) {
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'male' ? 5 : -161);
  const maintenance = bmr * activity;
  const target = maintenance * GOALS[goal];
  const kcal = Math.round(Math.max(target, MIN_KCAL[sex]));
  return {
    bmr: Math.round(bmr),
    maintenance: Math.round(maintenance),
    kcal,
    raisedToMin: target < MIN_KCAL[sex],
    bmi: weight / (height / 100) ** 2,
    // Белки 30%, жиры 30%, углеводы 40% калорий
    protein: Math.round((kcal * 0.3) / 4),
    fat: Math.round((kcal * 0.3) / 9),
    carbs: Math.round((kcal * 0.4) / 4),
  };
}

// Норма воды в мл: 30 мл на кг веса плюс надбавка за активность (ключ — коэффициент из формы)
const WATER_EXTRA = { 1.2: 0, 1.375: 200, 1.55: 400, 1.725: 600, 1.9: 800 };
const WATER_MIN = 1500;
const WATER_MAX = 4000;

function calcWater({ weight, activity }) {
  const ml = weight * 30 + WATER_EXTRA[activity];
  return Math.round(Math.min(WATER_MAX, Math.max(WATER_MIN, ml)) / 100) * 100;
}

function portion(entry) {
  const k = entry.grams / 100;
  return { kcal: entry.kcal * k, protein: entry.protein * k, fat: entry.fat * k, carbs: entry.carbs * k };
}

function sumEntries(entries) {
  const total = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  for (const entry of entries) {
    const p = portion(entry);
    for (const key in total) total[key] += p[key];
  }
  return total;
}

if (typeof module !== 'undefined') module.exports = { calcNorm, calcWater, portion, sumEntries };
