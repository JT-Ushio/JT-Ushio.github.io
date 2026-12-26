'use strict';

// Keep the visible [at] notation and build the mail link only on activation.
const contactEmail = document.getElementById('contact-email');
if (contactEmail) {
  contactEmail.href = '#contact';
  for (const link of document.querySelectorAll('.email-link')) {
    link.addEventListener('click', event => {
      event.preventDefault();
      window.location.href = 'mailto:' + contactEmail.textContent.replace('[at]', '@');
    });
  }
}

// Keep the profile, publication list and citation links usable without JavaScript.
const root = document.documentElement;
const appearance = document.querySelector('.appearance');
function setTheme(theme) {
  root.dataset.theme = theme;
  const label = theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
  appearance.setAttribute('aria-label', label);
  appearance.title = label;
}
let savedTheme;
try { savedTheme = localStorage.getItem('tao-theme'); } catch {}
setTheme(savedTheme === 'dark' ? 'dark' : 'light');
appearance.hidden = false;
appearance.addEventListener('click', () => {
  setTheme(root.dataset.theme === 'light' ? 'dark' : 'light');
  try { localStorage.setItem('tao-theme', root.dataset.theme); } catch {}
});

// Measure through the last visible entry, including gaps and wrapped lines.
for (const toggle of document.querySelectorAll('.list-toggle')) {
  const list = document.getElementById(toggle.getAttribute('aria-controls'));
  const count = Number(toggle.dataset.visible);
  if (list.children.length <= count) continue;

  const visible = Array.from(list.children).slice(0, count);
  function sizeList() {
    const top = visible[0].getBoundingClientRect().top;
    const bottom = visible[count - 1].getBoundingClientRect().bottom;
    list.style.setProperty('--list-height', Math.ceil(bottom - top) + 'px');
  }
  sizeList();
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(sizeList);
    visible.forEach(item => observer.observe(item));
  } else {
    window.addEventListener('resize', sizeList);
  }

  const showAll = 'Show all (' + list.children.length + ')';
  toggle.textContent = showAll;
  toggle.hidden = false;
  list.tabIndex = 0;
  toggle.addEventListener('click', () => {
    const expand = list.classList.toggle('expanded');
    toggle.setAttribute('aria-expanded', String(expand));
    toggle.textContent = expand ? 'Show less' : showAll;
    list.tabIndex = expand ? -1 : 0;
    list.scrollTop = 0;
  });
}

const papers = document.querySelectorAll('.paper');
const citation = document.getElementById('citation');
const entry = citation.querySelector('code');
const feedback = citation.querySelector('[role="status"]');
if (typeof citation.showModal === 'function') {
  for (const paper of papers) {
    paper.querySelector('.cite').addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      feedback.textContent = '';
      entry.textContent = paper.querySelector('.reference').content.textContent;
      citation.showModal();
      citation.querySelector('pre').scrollTop = 0;
    });
  }
  citation.addEventListener('click', event => {
    if (event.target !== citation) return;
    const box = citation.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) citation.close();
  });
  document.getElementById('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(entry.textContent);
      feedback.textContent = 'Copied';
    } catch {
      window.getSelection().selectAllChildren(entry);
      feedback.textContent = 'Citation selected. Use your copy shortcut.';
    }
  });
}

const more = document.querySelector('.more');
document.addEventListener('click', event => {
  if (!more.contains(event.target) || event.target.closest('a')) more.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && more.open) {
    more.open = false;
    more.querySelector('summary').focus();
  }
});
more.addEventListener('focusout', event => {
  if (!more.contains(event.relatedTarget)) more.open = false;
});

const links = Array.from(document.querySelectorAll('nav > a'));
const sections = links.map(link => document.querySelector(link.hash));
const nav = document.querySelector('nav');
let current;
function highlightSection() {
  const bottom = window.scrollY + window.innerHeight >= root.scrollHeight - 2;
  const requested = links.find(link => link.hash === location.hash);
  const threshold = parseFloat(getComputedStyle(root).scrollPaddingTop) + 8;
  const selected = bottom
    ? requested && document.querySelector(requested.hash).getBoundingClientRect().top >= 0
      ? requested : links[links.length - 1]
    : links[sections.reduce((last, section, index) =>
        section.getBoundingClientRect().top <= threshold ? index : last, 0)];
  if (current === selected) return;
  current = selected;
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === selected.hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', highlightSection, {passive: true});
window.addEventListener('hashchange', highlightSection);
window.addEventListener('resize', highlightSection);
highlightSection();
