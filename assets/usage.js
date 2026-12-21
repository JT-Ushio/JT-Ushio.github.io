'use strict';

// Read the same public snapshot as the GitHub profile. The local copy works
// when GitHub is unreachable. Never request access to a visitor's account.
(() => {
  const byId = id => document.getElementById(id);
  const link = byId('codex');
  const dialog = byId('usage');
  const calendar = byId('calendar');
  const months = byId('months');
  if (!dialog.showModal || location.protocol === 'file:') return;

  const dayMs = 86400000;
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  const formatDay = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
  const formatDate = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeZone: 'Asia/Shanghai'});
  let snapshot;

  function selectDay(cell) {
    const previous = calendar.querySelector('[tabindex="0"]');
    if (previous) previous.tabIndex = -1;
    cell.tabIndex = 0;
    byId('day').textContent = cell.getAttribute('aria-label');
  }

  function drawCalendar(data) {
    const buckets = new Map(data.dailyUsageBuckets.map(d => [d.startDate, d.tokens]));
    const totals = [...buckets.values()].filter(n => n > 0).sort((a, b) => a - b);
    const thresholds = [0.25, 0.5, 0.75].map(q => totals[Math.floor(totals.length * q)]);
    const end = Date.parse(data.capturedAt.slice(0, 10));
    const start = end - (25 * 7 + new Date(end).getUTCDay()) * dayMs;
    calendar.replaceChildren();
    months.replaceChildren();
    let latest;
    for (let t = start; t <= end; t += dayMs) {
      const date = new Date(t);
      const column = Math.floor((t - start) / (7 * dayMs)) + 1;
      if (date.getUTCDate() <= 7 && date.getUTCDay() === 0 && column <= 24) {
        const month = document.createElement('span');
        month.style.gridColumn = String(column);
        month.textContent = date.toLocaleString('en-US', {month: 'short', timeZone: 'UTC'});
        months.append(month);
      }
      const tokens = buckets.get(date.toISOString().slice(0, 10));
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.tabIndex = -1;
      if (tokens !== undefined) {
        latest = cell;
        cell.dataset.level = tokens > 0 ? 1 + thresholds.filter(q => tokens > q).length : 0;
      }
      const label = tokens === undefined ? 'No data' : tokens.toLocaleString('en-US') + ' tokens';
      cell.setAttribute('aria-label', formatDay.format(date) + ' · ' + label);
      calendar.append(cell);
    }
    selectDay(latest || calendar.lastElementChild);
  }

  for (const event of ['pointerover', 'focusin', 'click']) {
    calendar.addEventListener(event, e => {
      if (e.target.matches('button')) selectDay(e.target);
    });
  }
  calendar.addEventListener('keydown', e => {
    const step = {ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1}[e.key];
    if (!step) return;
    e.preventDefault();
    const index = Array.prototype.indexOf.call(calendar.children, e.target);
    calendar.children[index + step]?.focus();
  });

  link.addEventListener('click', e => {
    if (!snapshot || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const s = snapshot.summary;
    byId('lifetime').textContent = compact.format(s.lifetimeTokens);
    byId('lifetime').title = s.lifetimeTokens.toLocaleString('en-US');
    byId('peak').textContent = compact.format(s.peakDailyTokens);
    byId('peak').title = s.peakDailyTokens.toLocaleString('en-US');
    byId('streak').textContent = s.currentStreakDays + ' days';
    byId('longest').textContent = s.longestStreakDays + ' days';
    byId('as-of').textContent = 'Updated ' + formatDate.format(new Date(snapshot.capturedAt));
    drawCalendar(snapshot);
    dialog.showModal();
  });

  async function readUsage(url) {
    const result = await fetch(url, {credentials: 'omit', referrerPolicy: 'no-referrer'});
    if (!result.ok) return;
    const data = await result.json();
    const valid = n => Number.isSafeInteger(n) && n >= 0;
    const summary = data?.summary;
    if (!summary || !Number.isFinite(Date.parse(data.capturedAt)) ||
        ![summary.lifetimeTokens, summary.peakDailyTokens, summary.currentStreakDays, summary.longestStreakDays].every(valid) ||
        !Array.isArray(data.dailyUsageBuckets) ||
        !data.dailyUsageBuckets.every(d => valid(d.tokens) && typeof d.startDate === 'string')) return;
    if (snapshot && Date.parse(data.capturedAt) <= Date.parse(snapshot.capturedAt)) return;
    snapshot = data;
    link.querySelector('strong').textContent = compact.format(summary.lifetimeTokens);
    link.title = 'Codex usage · ' + formatDate.format(new Date(data.capturedAt));
    link.setAttribute('aria-haspopup', 'dialog');
  }

  // Leave the normal profile link available if neither copy loads.
  Promise.allSettled([
    readUsage('assets/codex-usage-data.json'),
    readUsage('https://raw.githubusercontent.com/JT-Ushio/JT-Ushio/main/assets/codex-usage-data.json')
  ]);
})();
