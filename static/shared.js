const status = document.querySelector('#publicStatus');
const list = document.querySelector('#publicCards');
const dark = matchMedia('(prefers-color-scheme: dark)');
function theme() {
  const choice = localStorage.getItem('colonias-theme');
  document.documentElement.dataset.theme = choice === 'dark' || (choice !== 'light' && dark.matches)
    ? 'colonias-dark' : 'colonias';
}
dark.addEventListener('change', theme);
theme();

function element(tag, value, parent) {
  const node = document.createElement(tag);
  node.textContent = value;
  parent.append(node);
  return node;
}
function render(card) {
  const item = element('article', '', list);
  item.className = 'card public-card';
  element('h3', card.name, item);
  element('p', [card.brand, card.year].filter(Boolean).join(' · '), item);
  try {
    const url = new URL(card.photo || card.img || '/icon.svg', location.origin);
    if (['http:', 'https:'].includes(url.protocol)) {
      const image = element('img', '', item);
      image.src = url.href;
      image.className = 'bottle-photo';
      image.alt = 'Foto del frasco';
      image.loading = 'lazy';
    }
  } catch {}
  for (const value of [card.family || card.data?.fragrantica?.family, card.season, card.occasion].filter(Boolean)) {
    element('p', value, item);
  }
  const hasNotes = pyramid => Object.values(pyramid ?? {}).some(value => value?.length);
  const notes = card.notes ?? [card.data?.catalogo?.pyramid, card.data?.fragrantica?.pyramid, card.data?.parfumo?.pyramid].find(hasNotes);
  for (const [key, label] of [['salida', 'Salida'], ['corazon', 'Corazón'], ['fondo', 'Fondo'], ['lineal', 'Lineales']]) {
    if (!Array.isArray(notes?.[key]) || !notes[key].length) continue;
    const row = element('p', '', item);
    element('strong', label + ' · ', row);
    element('span', notes[key].join(', '), row);
  }
}
try {
  const response = await fetch('/api/public/' + location.pathname.split('/')[2], { cache: 'no-store' });
  if (response.status === 404) status.textContent = 'Este enlace ya no está disponible.';
  else if (!response.ok) throw new Error();
  else {
    const { cards } = await response.json();
    status.textContent = cards.length ? `${cards.length} fichas · Solo lectura` : 'La colección está vacía.';
    for (const { card } of cards) render(card);
  }
} catch {
  status.textContent = 'No se ha podido abrir la colección. Comprueba la conexión e inténtalo de nuevo.';
}
