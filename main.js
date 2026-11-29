const profile=window.PROFILE;
let language='en';
document.title=profile.name;
document.getElementById('name').textContent=profile.name+(profile.chineseName?' / '+profile.chineseName:'');

const links=document.getElementById('profile-links');links.replaceChildren();
for(const [label,url] of [['Email',profile.email?'mailto:'+profile.email:''],['GitHub',profile.github],['Scholar',profile.scholar],['CV',profile.cv]]){if(!url)continue;const a=document.createElement('a');a.textContent=label;a.href=url;if(!url.startsWith('mailto:')){a.target='_blank';a.rel='noopener noreferrer'}if(links.childNodes.length)links.append(document.createTextNode(' \u00a0/\u00a0 '));links.append(a)}
if(profile.portrait){
  const p=document.getElementById('portrait');
  const i=p.querySelector('img')||document.createElement('img');
  i.src=profile.portrait;i.alt=profile.name;i.width=256;i.height=256;i.decoding='async';
  Object.assign(p.style,{maxHeight:'256px',overflow:'hidden'});
  Object.assign(i.style,{display:'block',width:'100%',maxWidth:'256px',height:'auto',maxHeight:'256px',objectFit:'contain',borderRadius:'50%'});
  if(!i.parentNode)p.append(i);
}
function setLanguage(lang){language=lang;document.getElementById('bio').innerHTML=profile.bio[lang];document.documentElement.lang=lang==='zh'?'zh-CN':'en';document.querySelectorAll('[data-en]').forEach(el=>el.textContent=el.dataset[lang]);for(const key of ['role','interests']){const el=document.getElementById(key);if(el)el.textContent=profile[key][lang]};document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)))}
document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>setLanguage(b.dataset.lang)));setLanguage(language);
const citations={
omninavbench:`@inproceedings{sun2026omninavbench,
  title = {Beyond Isolation: A Unified Benchmark for General-Purpose Navigation},
  author = {Sun, Samson and Yang, Tianyi and Wang, Tengyue and Xue, Yikai and Xu, Zhengjie and Zhang, Lingming and Zhang, Qichen and Liang, Chao and Zhang, Zhipeng},
  booktitle = {Robotics: Science and Systems},
  year = {2026},
  url = {https://www.roboticsproceedings.org/rss22/p132.html}
}`,

opendepth:`@article{zhang2026opendepth,
  title = {OpenDepth: Repurposing Image Editing Priors for Robust Open-World Monocular Depth Estimation},
  author = {Zhang, Mengke and Yang, Tianyi and Li, Xinzhuo and Ming, Anlong},
  journal = {arXiv preprint arXiv:2610.17610},
  year = {2026},
  url = {https://arxiv.org/abs/2610.17610}
}`,
drive3r:`@article{yang2026drive3r,
  title = {Drive3R: Block-wise Streaming Geometric Foundation Models for Autonomous Driving},
  author = {Yang, Tianyi and Yang, Haojun and Xiao, Jipeng and Chen, Xuesong and Shi, Shaoshuai and Jiang, Li and Zhang, Zhipeng},
  journal = {arXiv preprint arXiv:2610.15112},
  year = {2026},
  url = {https://arxiv.org/abs/2610.15112}
}`};
const dialog=document.getElementById('citation-dialog');
const citationText=document.getElementById('citation-text');
const status=document.getElementById('copy-status');
document.querySelectorAll('[data-bib]').forEach(b=>b.addEventListener('click',()=>{citationText.textContent=citations[b.dataset.bib];status.textContent='';dialog.showModal()}));
document.getElementById('close-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
document.getElementById('copy-citation').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(citationText.textContent);status.textContent=language==='zh'?'已复制':'Copied'}catch{const s=window.getSelection();s.removeAllRanges();const r=document.createRange();r.selectNodeContents(citationText);s.addRange(r);status.textContent=language==='zh'?'请复制已选中的文本':'Please copy the selected text'}});

// Check GitHub whenever the page becomes active, and keep the last known counts offline.
const starRefreshInterval = 4 * 60 * 1000;
const starRefreshCooldown = 15 * 1000;
const starCachePrefix = 'github-stars:v1:';
const starNumberFormat = new Intl.NumberFormat('en-US');
let lastStarRefresh = -Infinity;
let starRetryAfter = 0;
let starRefreshInProgress = false;

function validStarCount(count) {
  return Number.isSafeInteger(count) && count >= 0;
}

function renderGithubStars(badge, count, updatedAt) {
  badge.textContent = '★ ' + starNumberFormat.format(count);
  badge.setAttribute('aria-label', count + ' GitHub stars');
  badge.title = 'GitHub stars · Checked ' + new Date(updatedAt).toLocaleString();
}

const starBadges = [];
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
  starBadges.push({ repo, badge, key });
}

async function refreshGithubStars({ repo, badge, key }) {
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
  if (document.visibilityState !== 'visible' || navigator.onLine === false
      || starRefreshInProgress || now < starRetryAfter
      || now - lastStarRefresh < starRefreshCooldown) return;

  lastStarRefresh = now;
  starRefreshInProgress = true;
  try {
    for (const entry of starBadges) {
      if (document.visibilityState !== 'visible' || Date.now() < starRetryAfter) break;
      await refreshGithubStars(entry);
    }
  } finally {
    starRefreshInProgress = false;
  }
}

void refreshVisibleStarCounts();
setInterval(refreshVisibleStarCounts, starRefreshInterval);
document.addEventListener('visibilitychange', refreshVisibleStarCounts);
window.addEventListener('focus', refreshVisibleStarCounts);
window.addEventListener('online', refreshVisibleStarCounts);
window.addEventListener('pageshow', event => {
  if (event.persisted) void refreshVisibleStarCounts();
});
