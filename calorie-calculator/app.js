const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('ru-RU');
const STORAGE_KEY = 'calorie-calculator';
const NUTRIENTS = ['kcal', 'protein', 'fat', 'carbs'];
const MACROS = [['protein', 'Белки'], ['fat', 'Жиры'], ['carbs', 'Углеводы']];

const state = { profile: null, days: {}, custom: [], ...load() };

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {}; // хранилище недоступно или повреждено
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // без хранилища приложение работает до закрытия вкладки
  }
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function fact(label, value) {
  const div = el('div');
  div.append(el('dt', label), el('dd', value));
  return div;
}

function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const normalize = (name) => name.trim().toLowerCase();
const allProducts = () => [...state.custom, ...PRODUCTS];
const findProduct = (name) => allProducts().find((p) => normalize(p.name) === normalize(name));
const getNorm = () => state.profile && calcNorm(state.profile);

function renderNorm() {
  const norm = getNorm();
  $('norm').replaceChildren();
  if (!norm) return;

  const big = el('p', undefined, 'big');
  big.append(el('span', 'Ккал в день'), el('strong', fmt(norm.kcal)));
  $('norm').append(big);

  if (norm.raisedToMin) {
    $('norm').append(el('p', 'Расчёт получился слишком низким, поэтому показан безопасный минимум. Меньше есть стоит только под наблюдением врача.', 'notice'));
  }
  if (norm.bmi < 18.5 && state.profile.goal === 'lose') {
    $('norm').append(el('p', 'Ваш вес уже ниже нормы для этого роста. Снижать его без консультации врача не стоит.', 'notice'));
  }

  const water = calcWater(state.profile);
  const waterLine = el('p', undefined, 'big water');
  waterLine.append(
    el('span', 'Вода в день'),
    el('strong', `${(water / 1000).toLocaleString('ru-RU', { minimumFractionDigits: 1 })} л`),
  );
  $('norm').append(
    waterLine,
    el('p', `Это около ${Math.round(water / 250)} стаканов по 250 мл, считая все напитки. В жару нужно больше. При болезнях почек или сердца норму определяет врач.`, 'hint water-hint'),
  );

  const facts = el('dl', undefined, 'facts');
  for (const [key, label] of MACROS) facts.append(fact(label, `${norm[key]} г`));
  facts.append(
    fact('Для сохранения веса', `${fmt(norm.maintenance)} ккал`),
    fact('Основной обмен', `${fmt(norm.bmr)} ккал`),
    fact('Индекс массы тела', norm.bmi.toFixed(1).replace('.', ',')),
  );
  $('norm').append(facts);
}

function renderDiary() {
  const entries = state.days[$('date').value] || [];
  const total = sumEntries(entries);
  const norm = getNorm();

  $('total').textContent = fmt(total.kcal);
  $('of-norm').textContent = norm ? `из ${fmt(norm.kcal)} ккал` : 'ккал';
  $('progress').hidden = !norm;
  if (norm) {
    const left = norm.kcal - Math.round(total.kcal);
    $('progress').value = Math.min(100, (total.kcal / norm.kcal) * 100);
    $('progress').classList.toggle('over', left < 0);
    $('left').textContent = left >= 0 ? `Осталось ${fmt(left)} ккал` : `Больше нормы на ${fmt(-left)} ккал`;
  } else {
    $('left').textContent = 'Рассчитайте норму, чтобы видеть остаток на день.';
  }

  $('macros').replaceChildren(...MACROS.map(([key, label]) =>
    fact(label, `${fmt(total[key])}${norm ? ` / ${norm[key]}` : ''} г`)));

  $('empty').hidden = entries.length > 0;
  $('entries').replaceChildren(...entries.map((entry, index) => {
    const li = el('li');
    const name = el('span', entry.name, 'name');
    name.append(el('small', `${entry.grams.toLocaleString('ru-RU')} г`));
    const remove = el('button', '×');
    remove.type = 'button';
    remove.setAttribute('aria-label', `Удалить: ${entry.name}`);
    remove.addEventListener('click', () => {
      entries.splice(index, 1);
      save();
      renderDiary();
      $('food').elements.name.focus();
    });
    li.append(name, el('span', `${fmt(portion(entry).kcal)} ккал`), remove);
    return li;
  }));
}

function renderProducts() {
  const names = new Map(allProducts().map((p) => [normalize(p.name), p.name]));
  $('products').replaceChildren(...[...names.values()].map((name) => {
    const option = el('option');
    option.value = name;
    return option;
  }));
}

$('profile').addEventListener('submit', (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target));
  for (const key of ['age', 'height', 'weight', 'activity']) data[key] = Number(data[key]);
  state.profile = data;
  save();
  renderNorm();
  renderDiary();
});

const food = $('food').elements;
let autofilled = false;

food.name.addEventListener('input', () => {
  const product = findProduct(food.name.value);
  // Стираем только подставленные значения, введённые вручную не трогаем
  if (product || autofilled) {
    for (const key of NUTRIENTS) food[key].value = product ? product[key] : '';
  }
  autofilled = Boolean(product);
});

$('food').addEventListener('submit', (event) => {
  event.preventDefault();
  const name = food.name.value.trim();
  if (!name) {
    food.name.value = '';
    food.name.reportValidity();
    return;
  }
  const product = { name };
  for (const key of NUTRIENTS) product[key] = Number(food[key].value);

  // Новый или изменённый продукт запоминаем для следующего раза
  const known = findProduct(name);
  if (!known || NUTRIENTS.some((key) => known[key] !== product[key])) {
    state.custom = state.custom.filter((p) => normalize(p.name) !== normalize(name));
    state.custom.push(product);
    renderProducts();
  }

  const date = $('date').value;
  (state.days[date] ||= []).push({ ...product, grams: Number(food.grams.value) });
  save();
  renderDiary();
  event.target.reset();
  autofilled = false;
  food.name.focus();
});

$('date').addEventListener('change', () => {
  if (!$('date').value) $('date').value = today();
  renderDiary();
});

$('date').value = today();
if (state.profile) {
  for (const [key, value] of Object.entries(state.profile)) $('profile').elements[key].value = value;
}
renderProducts();
renderNorm();
renderDiary();
