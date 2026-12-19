const profile = window.PROFILE;
let language = 'en';
const heading = document.getElementById('name');
const displayName = [profile.name, profile.chineseName].filter(Boolean).join(' / ');
// A different profile name uses the text heading instead of this wordmark.
if (displayName !== heading.textContent.trim()) heading.textContent = displayName;

const links = document.getElementById('profile-links');
const emailUrl = profile.email && 'mailto:' + profile.email;
document.getElementById('copyright-name').textContent = profile.name;
document.querySelector('.footer-main').hidden = !emailUrl && !profile.github;
document.querySelector('.contact-links span').hidden = !emailUrl || !profile.github;
for (const [id, url] of [
  ['contact', emailUrl || profile.github],
  ['footer-email', emailUrl],
  ['footer-github', profile.github],
]) {
  const link = document.getElementById(id);
  link.hidden = !url;
  if (url) link.href = url;
}

links.replaceChildren();
for (const [label, url, icon] of [
  ['Email', emailUrl, 'mail'],
  ['GitHub', profile.github, 'github'],
  ['Scholar', profile.scholar, 'external'],
  ['CV', profile.cv, 'external'],
]) {
  if (!url) continue;
  const link = document.createElement('a');
  link.className = 'action';
  link.href = url;
  link.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${icon}"/></svg>`;
  if (icon === 'mail') {
    link.classList.add('primary');
    link.insertAdjacentHTML('beforeend', '<span data-en="Email" data-zh="邮箱">Email</span>');
  } else {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.append(label);
  }
  links.append(link);
}

const portrait = document.getElementById('portrait');
portrait.hidden = !profile.portrait;
if (profile.portrait) {
  const photo = portrait.querySelector('img');
  if (photo.getAttribute('src') !== profile.portrait) {
    photo.removeAttribute('srcset');
    photo.src = profile.portrait;
  }
  photo.alt = profile.name;
}

const header = document.getElementById('header');
const menu = document.getElementById('menu');
const navigation = document.getElementById('navigation');
const sections = [...navigation.querySelectorAll('a')].map(link => ({
  link, section: document.querySelector(link.hash),
}));

function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  header.classList.toggle('open', open);
}

menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
header.addEventListener('focusout', event => {
  if (!header.contains(event.relatedTarget)) setMenu(false);
});

function updateHeader() {
  const threshold = Math.min(220, window.innerHeight * 0.3);
  let current = sections[0].link;
  for (const {link, section} of sections) {
    if (section.getBoundingClientRect().top <= threshold) current = link;
  }
  header.classList.toggle('scrolled', window.scrollY > 48);
  if (current.hasAttribute('aria-current')) return;
  navigation.querySelector('[aria-current]')?.removeAttribute('aria-current');
  current.setAttribute('aria-current', 'location');
}
window.addEventListener('scroll', updateHeader, {passive: true});
window.addEventListener('resize', updateHeader);
window.addEventListener('pageshow', updateHeader);

const languageButtons = document.querySelectorAll('[data-lang]');
function setLanguage(lang) {
  // In WebKit, translated text above the card can scroll a playing preview out of view.
  const project = lang !== language ? document.querySelector('.project') : null;
  const previewRect = project?.getBoundingClientRect();
  language = lang;
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.getElementById('bio').innerHTML = profile.bio[lang];
  for (const el of document.querySelectorAll('[data-en]')) {
    if (el.textContent !== el.dataset[lang]) el.textContent = el.dataset[lang];
  }
  const interests = document.getElementById('interests');
  const topics = profile.interests[lang].split('·').map(topic => topic.trim());
  if (topics.length !== interests.children.length ||
      topics.some((topic, i) => interests.children[i].textContent !== topic)) {
    interests.replaceChildren(...topics.map(topic => {
      const span = document.createElement('span');
      span.textContent = topic;
      return span;
    }));
  }
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  }
  menu.setAttribute('aria-label', lang === 'zh' ? '菜单' : 'Menu');
  navigation.setAttribute('aria-label', lang === 'zh' ? '主导航' : 'Main');
  document.querySelector('.explore').setAttribute('aria-label', lang === 'zh' ? '向下探索' : 'Scroll to explore');
  document.querySelector('.modes').setAttribute('aria-label', lang === 'zh' ? '场景视图' : 'Scene views');
  document.querySelector('[data-view="depth"]').title = lang === 'zh' ? '估算的相对深度' : 'Estimated relative depth';
  document.querySelector('[data-view="points"]').title = lang === 'zh' ? '移动指针探索点云' : 'Move the pointer to explore the point cloud';
  const replay = document.getElementById('replay-signature');
  if (replay) {
    replay.title = lang === 'zh' ? '重播签名动画' : 'Replay signature';
    replay.setAttribute('aria-label', replay.title);
  }
  document.getElementById('close-dialog').setAttribute('aria-label', lang === 'zh' ? '关闭引用' : 'Close citation');
  document.querySelector('.court').setAttribute('aria-label', lang === 'zh' ? '让篮球弹跳' : 'Bounce the basketball');
  if (previewRect && previewRect.top < innerHeight && previewRect.bottom > 0) {
    window.scrollBy({ top: project.getBoundingClientRect().top - previewRect.top, behavior: 'instant' });
  }
  updateHeader();
}
languageButtons.forEach(button => button.addEventListener('click', () => setLanguage(button.dataset.lang)));
setLanguage(language);

function setupProjectPreview(video) {
  const toggle = video.closest('.project').querySelector('.project-toggle');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const limitData = connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
  let enabled = !reducedMotion.matches && !limitData;
  let visible = false;

  function updatePlayback() {
    if (!visible || document.hidden || !enabled) {
      video.pause();
      return;
    }
    // Assign one source on first use so even metadata waits for the card.
    if (!video.hasAttribute('src')) {
      const small = limitData || video.clientWidth <= 540;
      video.muted = true;
      video.src = small ? video.dataset.smallSrc : video.dataset.src;
    }
    video.play().catch(error => {
      // Safari may require a tap. A scroll-triggered pause can also abort play().
      if (error.name !== 'AbortError') {
        enabled = false;
        toggle.classList.remove('playing');
      }
    });
  }

  video.addEventListener('playing', () => video.classList.add('ready'));
  video.addEventListener('play', () => toggle.classList.add('playing'));
  video.addEventListener('pause', () => toggle.classList.remove('playing'));
  video.addEventListener('error', () => {
    enabled = false;
    video.classList.remove('ready');
    toggle.hidden = true;
  });
  toggle.addEventListener('click', () => {
    enabled = video.paused;
    updatePlayback();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      enabled = false;
      updatePlayback();
    }
  });
  document.addEventListener('visibilitychange', updatePlayback);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .15;
    updatePlayback();
  }, { threshold: .15 });
  observer.observe(video);
  toggle.hidden = false;
}
document.querySelectorAll('.project-cover video').forEach(setupProjectPreview);

const citations = {
  omninavbench: `@inproceedings{sun2026omninavbench,
  title = {Beyond Isolation: A Unified Benchmark for General-Purpose Navigation},
  author = {Sun, Samson and Yang, Tianyi and Wang, Tengyue and Xue, Yikai and Xu, Zhengjie and Zhang, Lingming and Zhang, Qichen and Liang, Chao and Zhang, Zhipeng},
  booktitle = {Robotics: Science and Systems},
  year = {2026},
  url = {https://www.roboticsproceedings.org/rss22/p132.html}
}`,

  opendepth: `@article{zhang2026opendepth,
  title = {OpenDepth: Repurposing Image Editing Priors for Robust Open-World Monocular Depth Estimation},
  author = {Zhang, Mengke and Yang, Tianyi and Li, Xinzhuo and Ming, Anlong},
  journal = {arXiv preprint arXiv:2610.17610},
  year = {2026},
  url = {https://arxiv.org/abs/2610.17610}
}`,
  drive3r: `@inproceedings{yang2027drive3r,
  title = {{Drive3R}: Block-wise Streaming Geometric Foundation Models for Autonomous Driving},
  author = {Yang, Tianyi and Yang, Haojun and Xiao, Jipeng and Chen, Xuesong and Shi, Shaoshuai and Jiang, Li and Zhang, Zhipeng},
  booktitle = {International Conference on Learning Representations},
  year = {2027},
  url = {https://arxiv.org/abs/2610.15112}
}`,
  driveverse: `@article{yang2026driveverse,
  title = {{DriveVerse}: Agentic Driving World Modeling for Generation, Simulation and Evaluation},
  author = {Yang, Tianyi and Wang, Chenjin and Wen, Zexuan and Luo, Tiangang and Chen, Tianle and Zhou, Zihan and Gao, Jun and Chen, Wenzheng},
  journal = {arXiv preprint arXiv:2612.17071},
  year = {2026},
  url = {https://arxiv.org/abs/2612.17071}
}`,
};

const dialog = document.getElementById('citation-dialog');
const citationText = document.getElementById('citation-text');
const copyStatus = document.getElementById('copy-status');
document.querySelectorAll('[data-bib]').forEach(button => {
  button.addEventListener('click', () => {
    citationText.textContent = citations[button.dataset.bib];
    copyStatus.textContent = '';
    dialog.showModal();
  });
});
document.getElementById('close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const {left, right, top, bottom} = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    dialog.close();
  }
});
document.getElementById('copy-citation').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(citationText.textContent);
    copyStatus.textContent = language === 'zh' ? '已复制' : 'Copied';
  } catch {
    const selection = window.getSelection();
    selection.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(citationText);
    selection.addRange(range);
    copyStatus.textContent = language === 'zh' ? '请复制已选中的文本' : 'Please copy the selected text';
  }
});

// Leave the embedded counts in place until the visitor approaches the papers.
const publications = document.getElementById('publications');
let papersNearby = false;
const starRefreshInterval = 4 * 60 * 1000;
const starRefreshCooldown = 15 * 1000;
const starCachePrefix = 'github-stars:v1:';
let starBadges;
let lastStarRefresh = -Infinity;
let starRetryAfter = 0;
let starRefreshInProgress = false;

function validStarCount(count) {
  return Number.isSafeInteger(count) && count >= 0;
}

function renderGithubStars(badge, count, updatedAt) {
  badge.textContent = '★ ' + count.toLocaleString('en-US');
  badge.setAttribute('aria-label', count + ' GitHub stars');
  badge.title = 'GitHub stars · Checked ' + new Date(updatedAt).toLocaleString();
}

function readStarBadges() {
  const entries = [];
  for (const link of document.querySelectorAll('[data-github-repo]')) {
    const repo = link.dataset.githubRepo;
    const badge = link.querySelector('.github-stars');
    if (!badge || !/^[-\w.]+\/[-\w.]+$/.test(repo)) continue;

    const key = starCachePrefix + repo;
    let count = Number(badge.dataset.count);
    let updatedAt = Number(badge.dataset.updatedAt);
    try {
      const cached = JSON.parse(localStorage.getItem(key));
      if (cached && validStarCount(cached.count) && Number.isFinite(cached.updatedAt)
          && cached.updatedAt > updatedAt && cached.updatedAt <= Date.now()) {
        ({ count, updatedAt } = cached);
      }
    } catch {}
    renderGithubStars(badge, count, updatedAt);
    entries.push({ repo, badge, key, updatedAt });
  }
  return entries;
}

async function refreshGithubStars(entry) {
  const { repo, badge, key } = entry;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch('https://api.github.com/repos/' + repo, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      signal: controller.signal,
      credentials: 'omit',
    });

    const remaining = response.headers.get('x-ratelimit-remaining');
    if (remaining === '0' || response.status === 403 || response.status === 429) {
      const now = Date.now();
      const retryDelay = Number(response.headers.get('retry-after')) * 1000;
      const resetAt = Number(response.headers.get('x-ratelimit-reset')) * 1000;
      const retryAt = Math.max(retryDelay > 0 ? now + retryDelay : 0, remaining === '0' ? resetAt : 0);
      starRetryAfter = retryAt > now ? retryAt : now + 60 * 1000;
    }

    if (!response.ok) return;
    const { stargazers_count: count } = await response.json();
    if (!validStarCount(count)) return;

    const updatedAt = Date.now();
    entry.updatedAt = updatedAt;
    renderGithubStars(badge, count, updatedAt);
    try {
      localStorage.setItem(key, JSON.stringify({ count, updatedAt }));
    } catch {}
  } catch {
    // Keep the visible count if the connection fails or the request times out.
  } finally {
    clearTimeout(timeout);
  }
}

async function refreshVisibleStarCounts() {
  const now = Date.now();
  if (!papersNearby || document.visibilityState !== 'visible' || navigator.onLine === false
      || starRefreshInProgress || now < starRetryAfter
      || now - lastStarRefresh < starRefreshCooldown) return;

  lastStarRefresh = now;
  starRefreshInProgress = true;
  try {
    for (const entry of starBadges) {
      if (!papersNearby || document.visibilityState !== 'visible' || Date.now() < starRetryAfter) break;
      if (now - entry.updatedAt >= starRefreshInterval) await refreshGithubStars(entry);
    }
  } finally {
    starRefreshInProgress = false;
  }
}

const paperObserver = new IntersectionObserver(([entry]) => {
  papersNearby = entry.isIntersecting;
  if (!papersNearby) return;
  starBadges ??= readStarBadges();
  void refreshVisibleStarCounts();
}, { rootMargin: '600px 0px' });
paperObserver.observe(publications);

setInterval(refreshVisibleStarCounts, starRefreshInterval);
document.addEventListener('visibilitychange', refreshVisibleStarCounts);
window.addEventListener('focus', refreshVisibleStarCounts);
window.addEventListener('online', refreshVisibleStarCounts);
window.addEventListener('pageshow', event => {
  if (event.persisted) void refreshVisibleStarCounts();
});
