const input = document.querySelector('#header-search');
const form = document.querySelector('.header-search');
const cards = [...document.querySelectorAll('.person-card')];
const chips = [...document.querySelectorAll('[data-filter]')];
const count = document.querySelector('#result-count');
const empty = document.querySelector('#empty');
const adultNotice = document.querySelector('#adult-notice');
let category = 'All people';
const params = new URLSearchParams(location.search);
if (input) input.value = params.get('q') || '';
function applyFilters() {
  if (adultNotice) adultNotice.hidden = category !== 'Adult';
  const query = (input?.value || '').trim().toLocaleLowerCase();
  let visible = 0;
  for (const card of cards) {
    const matches = (category === 'All people' || card.dataset.category === category)
      && card.dataset.name.includes(query);
    card.hidden = !matches;
    if (matches) visible++;
  }
  if (count) count.textContent = visible + (visible === 1 ? ' profile' : ' profiles');
  if (empty) empty.hidden = visible > 0;
}
for (const chip of chips) {
  chip.addEventListener('click', () => {
    category = chip.dataset.filter;
    for (const c of chips) {
      c.classList.toggle('active', c === chip);
      c.setAttribute('aria-pressed', String(c === chip));
    }
    applyFilters();
  });
}
input?.addEventListener('input', applyFilters);
form?.addEventListener('click', () => input?.focus());
form?.addEventListener('submit', event => {
  event.preventDefault();
  applyFilters();
  document.querySelector('#explore')?.scrollIntoView({ behavior: 'smooth' });
});
document.addEventListener('keydown', event => {
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
    event.preventDefault();
    input?.focus();
  }
  if (event.key === 'Escape' && document.activeElement === input) {
    input.value = '';
    applyFilters();
    input.blur();
  }
});
applyFilters();
