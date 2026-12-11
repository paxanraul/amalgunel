const root = document.documentElement;
const envelope = document.querySelector('.envelope');
const invitation = document.querySelector('#invitation');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Keep the sheet out of the tab order until its cover has opened.
invitation.inert = true;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

// Tapping the seal simply starts the same sequence a little earlier.
let opening = false;
const autoOpen = setTimeout(() => openInvitation(), reduceMotion.matches ? 0 : 1350);
envelope.addEventListener('click', event => openInvitation(event.detail === 0));

async function openInvitation(keyboard = false) {
  if (opening) return;
  opening = true;
  clearTimeout(autoOpen);
  if (!keyboard && !reduceMotion.matches && envelope.getAnimations) {
    root.classList.add('opening');
    invitation.classList.add('revealing');
    await Promise.allSettled(envelope.getAnimations({ subtree: true }).map(animation => animation.finished));
  }
  root.classList.remove('opening', 'sealed');
  envelope.remove();
  invitation.inert = false;
  if (keyboard) document.querySelector('#couple').focus({ preventScroll: true });
}

if (!reduceMotion.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('waiting');
      reveal.unobserve(entry.target);
    }
  });
  document.querySelectorAll('.details section, .signature').forEach(element => {
    element.classList.add('waiting');
    reveal.observe(element);
  });
}

document.querySelector('.scroll').addEventListener('click', (event) => {
  event.preventDefault();
  document.querySelector('#guests').scrollIntoView({
    behavior: event.detail && !reduceMotion.matches ? 'smooth' : 'instant'
  });
});

const start = Date.parse(document.querySelector('#event-time').dateTime);
const clock = document.querySelector('.clock');
const fields = [...clock.children];
const labels = [
  ['день', 'дня', 'дней'],
  ['час', 'часа', 'часов'],
  ['минута', 'минуты', 'минут'],
  ['секунда', 'секунды', 'секунд']
];
const plural = new Intl.PluralRules('ru');
const forms = { one: 0, few: 1, many: 2 };
let tick;

function updateCountdown() {
  clearTimeout(tick);
  const remaining = start - Date.now();
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60, seconds % 60];

  values.forEach((value, i) => {
    const number = String(value).padStart(2, '0');
    const field = fields[i];
    if (field.firstElementChild.textContent !== number) {
      field.firstElementChild.textContent = number;
      field.lastElementChild.textContent = labels[i][forms[plural.select(value)]];
    }
  });

  if (remaining > 0) {
    tick = setTimeout(updateCountdown, remaining % 1000 || 1000);
  } else {
    document.querySelector('#remaining').textContent = '24 декабря 2026 года в 17:00';
    clock.hidden = true;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(tick);
  else updateCountdown();
});
updateCountdown();

// The audio file starts at 00:34 of the recording, including on each loop.
const music = document.querySelector('#music');
const musicButton = document.querySelector('.music');
const musicLabel = musicButton.querySelector('span');
let startOnGesture = true;
let resumeOnReturn = false;
let fadeFrame;

function showPlayback(playing) {
  const label = playing ? 'Пауза' : music.played.length > 0 ? 'Продолжить' : 'Включить музыку';
  musicButton.classList.toggle('playing', playing);
  musicButton.setAttribute('aria-label', playing ? 'Поставить музыку на паузу' : label);
  musicLabel.textContent = label;
}

async function startMusic() {
  if (document.hidden) return;
  try {
    music.volume = 0.05;
    await music.play();
  } catch (error) {
    if (error.name === 'AbortError') return;
    showPlayback(false);
    if (error.name === 'NotSupportedError') {
      musicButton.hidden = true;
      startOnGesture = false;
    }
  }
}

music.addEventListener('playing', () => {
  startOnGesture = false;
  showPlayback(true);
  cancelAnimationFrame(fadeFrame);
  const started = performance.now();
  function fade(now) {
    const progress = Math.min(1, Math.max(0, (now - started) / 900));
    music.volume = 0.05 + 0.5 * progress;
    if (progress < 1) fadeFrame = requestAnimationFrame(fade);
  }
  fadeFrame = requestAnimationFrame(fade);
});
music.addEventListener('pause', () => {
  cancelAnimationFrame(fadeFrame);
  showPlayback(false);
});
musicButton.addEventListener('click', () => {
  startOnGesture = false;
  resumeOnReturn = false;
  if (music.paused) startMusic();
  else music.pause();
});

// Some browsers require a real user gesture before they allow audible playback.
function unlockMusic(event) {
  if (!startOnGesture || !music.paused || musicButton.contains(event.target)) return;
  if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
  startMusic();
}
for (const type of ['click', 'touchend', 'keydown']) {
  document.addEventListener(type, unlockMusic, { capture: true, passive: true });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resumeOnReturn = !music.paused;
    music.pause();
  } else if (resumeOnReturn || startOnGesture) {
    resumeOnReturn = false;
    startMusic();
  }
});
musicButton.hidden = false;
startMusic();
