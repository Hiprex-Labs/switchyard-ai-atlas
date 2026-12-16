const root = document.documentElement;
const toggle = document.querySelector('#theme');
const scheme = matchMedia('(prefers-color-scheme: dark)');
let preference;
try { preference = localStorage.getItem('switchyard-theme'); } catch {}
function renderTheme() {
  const dark = preference ? preference === 'dark' : scheme.matches;
  root.dataset.theme = dark ? 'dark' : 'light';
  toggle.setAttribute('aria-pressed', String(dark));
}
toggle.addEventListener('click', () => {
  preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('switchyard-theme', preference); } catch {}
  renderTheme();
});
scheme.addEventListener('change', renderTheme);
renderTheme();
toggle.hidden = false;
