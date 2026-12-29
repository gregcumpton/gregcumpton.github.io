(() => {
  const nav = document.querySelector('nav[aria-label="Main navigation"]');
  if (!nav) return;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'site-toggle';
  toggle.textContent = 'Menu';
  nav.id = 'site-menu';
  toggle.setAttribute('aria-controls', nav.id);
  const expand = value => toggle.setAttribute('aria-expanded', String(value));
  expand(false);
  toggle.addEventListener('click', () => expand(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.before(toggle);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      expand(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) expand(false);
  });
})();