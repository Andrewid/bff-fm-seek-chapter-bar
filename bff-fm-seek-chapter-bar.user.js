// ==UserScript==
// @name        BFF.fm Seek & Chapter Bar
// @namespace   local.bff.fm.player
// @version     1.5
// @description Jump to extracted playlist track timestamps via delta skip math on BFF.fm
// @match       *://*.bff.fm/*
// @grant       none
// @license     AGPL-3.0-or-later
// @copyright   2026, Drubuntu (https://openuserjs.org/users/Drubuntu)
// ==/UserScript==

(function () {
  'use strict';

  if (window.__bffSeekBarTimer) {
    clearInterval(window.__bffSeekBarTimer);
  }
  if (window.__bffSeekStepTimer) {
    clearInterval(window.__bffSeekStepTimer);
  }

  let chapterEntries = [];
  let lastRenderedClock = '';
  let isBarVisible = true;
  let hasUserStartedOrMoved = false;

  function ensureHelperStyles() {
    if (document.getElementById('bff-seek-helper-style')) return;
    const style = document.createElement('style');
    style.id = 'bff-seek-helper-style';
    style.textContent = `
      time.TracklistItem-timestamp[data-bff-seek-bound="1"] {
        cursor: pointer;
        text-underline-offset: 2px;
      }
      time.TracklistItem-timestamp[data-bff-seek-bound="1"].is-active-track {
        color: #d8dde6;
        text-decoration: underline;
      }
    `;
    document.head.appendChild(style);
  }

  function parseTimestampToSeconds(raw) {
    const cleaned = (raw || '').trim();
    const primeMatch = cleaned.match(/^(\d+)\s*[′']\s*(\d{1,2})\s*[″"]?$/);
    if (primeMatch) {
      return Number(primeMatch[1]) * 60 + Number(primeMatch[2]);
    }
    const parts = cleaned.split(':').map(Number);
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    if (parts.length === 2 && parts.every(Number.isFinite)) {
      return parts[0] * 60 + parts[1];
    }
    return null;
  }

  function formatHms(totalSec) {
    if (!Number.isFinite(totalSec) || totalSec < 0) return '00:00:00';
    const s = Math.floor(totalSec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    return [
      String(h).padStart(2, '0'),
      String(m).padStart(2, '0'),
      String(rem).padStart(2, '0')
    ].join(':');
  }

  function getCaptionTimes() {
    const cap = document.querySelector('.MusicPlayer-archiveMode .SourceInfo-caption');
    const rawText = cap && cap.textContent ? cap.textContent.trim() : '';
    const matches = [...rawText.matchAll(/(\d{1,2}:)?\d{1,2}:\d{2}/g)]
      .map((m) => parseTimestampToSeconds(m[0]))
      .filter((n) => n !== null);

    return {
      hasCaption: Boolean(rawText),
      currentSeconds: matches[0] ?? null,
      totalSeconds: matches[1] ?? null
    };
  }

  function isArchivePlaying() {
    const audio = document.querySelector('audio');
    if (audio && !audio.paused && !audio.ended) {
      return true;
    }
    const playBtn = document.querySelector('.MusicPlayer-activePlayerBar .MusicPlayer-playButton, .MusicPlayer-activePlayerBar button[aria-label*="Pause" i]');
    const label = ((playBtn?.getAttribute('aria-label') || '') + ' ' + (playBtn?.textContent || '')).toLowerCase();
    return label.includes('pause');
  }

  function clickSkipStep(direction) {
    hasUserStartedOrMoved = true;
    if (direction > 0) {
      const fwdBtn = document.querySelector('.AdvancedPlaybackControls-skipForwardButton');
      if (fwdBtn) {
        fwdBtn.click();
        return 15;
      }
    } else if (direction < 0) {
      const backBtn = document.querySelector('.AdvancedPlaybackControls-skipBackButton');
      if (backBtn) {
        backBtn.click();
        return -30;
      }
    }
    return 0;
  }

  function seekBy(deltaSeconds) {
    if (!deltaSeconds) return;
    hasUserStartedOrMoved = true;
    const steps = deltaSeconds > 0
      ? Math.max(1, Math.round(deltaSeconds / 15))
      : Math.max(1, Math.round(Math.abs(deltaSeconds) / 30));
    for (let i = 0; i < steps; i++) {
      clickSkipStep(deltaSeconds);
    }
  }

  function seekToViaDelta(targetSeconds) {
    hasUserStartedOrMoved = true;
    if (window.__bffSeekStepTimer) {
      clearInterval(window.__bffSeekStepTimer);
      window.__bffSeekStepTimer = null;
    }

    const { currentSeconds: startNow } = getCaptionTimes();
    if (startNow !== null) {
      const initialDelta = targetSeconds - startNow;
      if (Math.abs(initialDelta) >= 10) {
        seekBy(initialDelta);
      }
    }

    let ticks = 0;
    window.__bffSeekStepTimer = setInterval(() => {
      ticks += 1;
      const { currentSeconds: cur } = getCaptionTimes();
      if (cur === null) {
        if (ticks >= 12) {
          clearInterval(window.__bffSeekStepTimer);
          window.__bffSeekStepTimer = null;
        }
        return;
      }

      const diff = targetSeconds - cur;
      if (Math.abs(diff) <= 15 || ticks >= 25) {
        clearInterval(window.__bffSeekStepTimer);
        window.__bffSeekStepTimer = null;
        return;
      }

      clickSkipStep(diff);
    }, 140);
  }

  function bindPlaylistTimestamps() {
    ensureHelperStyles();
    const items = [...document.querySelectorAll('li.Tracklisting-listItem, ol li, .Playlist-item, [itemtype*="MusicRecording"]')].filter(
      (el) => !el.closest('#bff-custom-seek-bar')
    );

    const chapters = [];
    for (const item of items) {
      const timeEl = item.querySelector('time.TracklistItem-timestamp, time');
      if (!timeEl) continue;

      const seconds = parseTimestampToSeconds(timeEl.textContent);
      if (seconds === null) continue;

      if (!timeEl.dataset.bffSeekBound) {
        timeEl.dataset.bffSeekBound = '1';
        timeEl.classList.remove('is-active-track');
        timeEl.title = `Jump to ${formatHms(seconds)}`;
        timeEl.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          seekToViaDelta(seconds);
        });
      }

      const titleLink = item.querySelector('.TracklistItem-title a, [itemprop="recordingOf"] a, strong a, strong');
      const artistLink = item.querySelector('.TracklistItem-artist a, [itemprop="byArtist"] a, [itemprop="byArtist"]');
      const title = titleLink ? titleLink.textContent.trim() : '';
      const artist = artistLink ? artistLink.textContent.trim() : '';
      const label = artist && title ? `${title} — ${artist}` : (title || artist || formatHms(seconds));

      chapters.push({
        item,
        timeEl,
        seconds,
        hms: formatHms(seconds),
        label
      });
    }
    return chapters;
  }

  function positionToggleNearPlayPause() {
    const toggleBtn = document.getElementById('bff-seek-toggle-btn');
    if (!toggleBtn) return;

    const btnSize = 28;
    const playTarget =
      document.querySelector('.MusicPlayer-activePlayerBar .ProgressPlayButton-progressRing') ||
      document.querySelector('.MusicPlayer-activePlayerBar .MusicPlayer-playButton.ProgressPlayButton') ||
      document.querySelector('.MusicPlayer-activePlayerBar .MusicPlayer-playButton') ||
      document.querySelector('.MusicPlayer-activePlayerBar');

    if (playTarget) {
      const playRect = playTarget.getBoundingClientRect();
      if (playRect.width > 0 && playRect.height > 0) {
        const leftPos = Math.max(8, Math.round(playRect.left - btnSize / 2));
        const topPos = Math.max(8, Math.round(playRect.top - btnSize - 2));
        toggleBtn.style.left = `${leftPos}px`;
        toggleBtn.style.top = `${topPos}px`;
        toggleBtn.style.bottom = 'auto';
        return;
      }
    }

    toggleBtn.style.left = '12px';
    toggleBtn.style.bottom = '84px';
    toggleBtn.style.top = 'auto';
  }

  function setBarVisibility(visible) {
    isBarVisible = Boolean(visible);
    const bar = document.getElementById('bff-custom-seek-bar');
    if (bar) {
      bar.style.display = isBarVisible ? 'flex' : 'none';
    }
    const toggleBtn = document.getElementById('bff-seek-toggle-btn');
    if (toggleBtn) {
      toggleBtn.title = isBarVisible ? 'Hide Seek & Chapter Bar' : 'Show Seek & Chapter Bar';
      toggleBtn.style.borderColor = isBarVisible ? '#818cf8' : '#4b5563';
      toggleBtn.style.background = isBarVisible ? '#1e1b4b' : '#23242a';
    }
  }

  function ensureToggleButton() {
    let btn = document.getElementById('bff-seek-toggle-btn');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'bff-seek-toggle-btn';
      btn.type = 'button';
      btn.innerHTML = '&#9206;';
      btn.setAttribute('aria-label', 'Toggle Seek & Chapter Bar');
      btn.style.cssText = [
        'position:fixed',
        'z-index:100000',
        'width:28px',
        'height:28px',
        'display:inline-flex',
        'align-items:center',
        'justify-content:center',
        'border-radius:999px',
        'border:1px solid #818cf8',
        'background:#1e1b4b',
        'color:#ffffff',
        'font-size:13px',
        'line-height:1',
        'cursor:pointer',
        'box-shadow:0 4px 12px rgba(0,0,0,0.45)'
      ].join(';');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setBarVisibility(!isBarVisible);
      });
      document.body.appendChild(btn);
    }
    positionToggleNearPlayPause();
    setBarVisibility(isBarVisible);
  }

  function updateTrackProgress() {
    positionToggleNearPlayPause();

    const { hasCaption, currentSeconds, totalSeconds } = getCaptionTimes();
    const playingOrMoved = isArchivePlaying() || hasUserStartedOrMoved || (currentSeconds !== null && currentSeconds > 0);

    const formattedCurrent = currentSeconds !== null ? formatHms(currentSeconds) : '00:00:00';
    const formattedTotal = totalSeconds !== null ? formatHms(totalSeconds) : null;
    const nextClockText = (currentSeconds !== null || hasCaption)
      ? (formattedTotal ? `${formattedCurrent} / ${formattedTotal}` : formattedCurrent)
      : 'Ready';

    const clock = document.getElementById('bff-seek-clock');
    if (clock && nextClockText !== lastRenderedClock) {
      lastRenderedClock = nextClockText;
      clock.textContent = nextClockText;
    }

    if (!chapterEntries.length) return;

    let activeIndex = -1;
    if (playingOrMoved && currentSeconds !== null) {
      for (let i = 0; i < chapterEntries.length; i++) {
        if (currentSeconds >= chapterEntries[i].seconds) {
          activeIndex = i;
        } else {
          break;
        }
      }
    }

    for (let i = 0; i < chapterEntries.length; i++) {
      const entry = chapterEntries[i];
      const nextStart = i + 1 < chapterEntries.length
        ? chapterEntries[i + 1].seconds
        : (totalSeconds && totalSeconds > entry.seconds ? totalSeconds : entry.seconds + 600);
      const span = Math.max(1, nextStart - entry.seconds);

      let pct = 0;
      if (playingOrMoved && currentSeconds !== null) {
        if (currentSeconds >= nextStart && i < chapterEntries.length - 1) {
          pct = 100;
        } else if (currentSeconds > entry.seconds) {
          pct = Math.max(0, Math.min(100, ((currentSeconds - entry.seconds) / span) * 100));
        }
      }

      const roundedPct = Math.round(pct);
      const isActive = i === activeIndex;
      const stateKey = `${isActive ? 1 : 0}:${roundedPct}`;
      if (entry.btn.dataset.bffState !== stateKey) {
        entry.btn.dataset.bffState = stateKey;
        const fillColor = isActive ? 'rgba(99, 102, 241, 0.45)' : 'rgba(75, 85, 99, 0.35)';
        const baseBg = isActive ? '#1e1b4b' : '#23242a';

        entry.btn.style.background = `linear-gradient(90deg, ${fillColor} ${pct.toFixed(1)}%, ${baseBg} ${pct.toFixed(1)}%)`;
        entry.btn.style.borderColor = isActive ? '#818cf8' : '#454a56';
        entry.btn.style.color = isActive ? '#ffffff' : '#f3f4f6';
        entry.btn.style.fontWeight = isActive ? '600' : '400';
      }

      if (entry.timeEl) {
        entry.timeEl.classList.toggle('is-active-track', isActive);
      }
    }
  }

  function makeBtn(text, title, handler) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = text;
    if (title) btn.title = title;
    btn.style.cssText = [
      'background:#23242a',
      'color:#f3f4f6',
      'border:1px solid #454a56',
      'border-radius:6px',
      'padding:4px 8px',
      'font-size:12px',
      'line-height:1.2',
      'cursor:pointer',
      'white-space:nowrap'
    ].join(';');
    btn.addEventListener('click', handler);
    return btn;
  }

  function buildBar() {
    const chapters = bindPlaylistTimestamps();
    ensureToggleButton();

    for (const oldBar of document.querySelectorAll('#bff-custom-seek-bar')) {
      oldBar.remove();
    }
    chapterEntries = [];
    lastRenderedClock = '';

    const playerBar = document.querySelector('.MusicPlayer-activePlayerBar');
    const bar = document.createElement('div');
    bar.id = 'bff-custom-seek-bar';
    bar.style.cssText = [
      'position:fixed',
      'left:12px',
      'right:12px',
      'bottom:' + (playerBar ? `${playerBar.getBoundingClientRect().height + 16}px` : '84px'),
      'z-index:99999',
      'display:' + (isBarVisible ? 'flex' : 'none'),
      'flex-wrap:wrap',
      'align-items:center',
      'gap:6px',
      'padding:8px 10px',
      'background:rgba(16,17,21,0.96)',
      'border:1px solid #383e4b',
      'border-radius:8px',
      'box-shadow:0 8px 24px rgba(0,0,0,0.5)',
      'font-family:system-ui,-apple-system,sans-serif',
      'color:#e5e7eb'
    ].join(';');

    const closeBtn = makeBtn('×', 'Hide Seek & Chapter Bar', () => setBarVisibility(false));
    closeBtn.style.marginLeft = 'auto';
    closeBtn.style.order = '999';
    closeBtn.style.padding = '4px 8px';
    closeBtn.style.fontWeight = '600';
    bar.appendChild(closeBtn);

    const clock = document.createElement('span');
    clock.id = 'bff-seek-clock';
    clock.textContent = '00:00:00';
    clock.style.cssText = 'min-width:132px;font-size:12px;font-variant-numeric:tabular-nums;padding:0 6px;color:#9ca3af;';
    bar.appendChild(clock);

    for (const [label, delta] of [
      ['-30s', -30],
      ['-10s', -10],
      ['+15s', 15],
      ['+30s', 30],
      ['+60s', 60]
    ]) {
      bar.appendChild(makeBtn(label, `Jump ${delta > 0 ? '+' : ''}${delta}s`, () => seekBy(delta)));
    }

    for (const ch of chapters) {
      const btn = makeBtn(
        `${ch.hms} ${ch.label}`,
        `Jump to ${ch.label} (${ch.hms})`,
        () => seekToViaDelta(ch.seconds)
      );
      bar.appendChild(btn);
      chapterEntries.push({ ...ch, btn });
    }

    document.body.appendChild(bar);
    updateTrackProgress();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildBar);
  } else {
    buildBar();
  }

  window.addEventListener('resize', positionToggleNearPlayPause);
  window.__bffSeekBarTimer = setInterval(updateTrackProgress, 500);
})();
