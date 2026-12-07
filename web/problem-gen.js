// Random practice problems for the problem bank (#/competitions?view=random).
//
// Two modes:
//   primes  — N is a product of k random primes whose sizes lie in a chosen range, so the
//             answer is known the moment the problem is made;
//   integer — N is a uniformly random integer of a chosen size; its factorization is not known.
//
// Everything is a pure function of the settings and a seed, so an address reproduces its
// problems. The generator is a plain 64-bit SplitMix stream: fine for exercises, not for keys.
import {escapeHTML as e, routeURL} from './lib.js';
import {tr} from './i18n.js';

export const GEN_LIMITS = {
  factors: [1, 12],
  count: [1, 20],
  digits: [1, 300],
  bits: [2, 1024],
};
export const GEN_DEFAULTS = {mode: 'primes', k: 2, unit: 'digits', min: 12, max: 16, count: 5};

const MASK = (1n << 64n) - 1n;

/** FNV-1a over the UTF-16 units of a string, 64 bits. */
function hash64(text) {
  let h = 0xcbf29ce484222325n;
  for (const ch of String(text)) {
    h ^= BigInt(ch.codePointAt(0));
    h = (h * 0x100000001b3n) & MASK;
  }
  return h;
}

/** SplitMix64: a deterministic stream of 64-bit words from a text seed. */
export function stream(seedText) {
  const mix = value => {
    let z = value;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK;
    return z ^ (z >> 31n);
  };
  let state = mix(hash64(seedText));
  const next = () => {
    state = (state + 0x9e3779b97f4a7c15n) & MASK;
    return mix(state);
  };
  const bits = count => {
    let value = 0n, have = 0;
    while (have < count) { value = (value << 64n) | next(); have += 64; }
    return value >> BigInt(have - count);
  };
  /** Uniform integer in [lo, hi], by rejection. */
  const between = (lo, hi) => {
    const span = hi - lo + 1n;
    if (span <= 1n) return lo;
    const width = span.toString(2).length;
    for (;;) { const r = bits(width); if (r < span) return lo + r; }
  };
  return {next, bits, between};
}

export function newSeed() {
  const words = new Uint32Array(2);
  const source = globalThis.crypto;
  if (source?.getRandomValues) source.getRandomValues(words);
  else { words[0] = Math.random() * 2 ** 32; words[1] = Math.random() * 2 ** 32; }
  return [...words].map(w => w.toString(36).padStart(7, '0')).join('').slice(-10);
}

const SMALL_PRIMES = (() => {
  const limit = 2000, sieve = new Uint8Array(limit + 1), out = [];
  for (let i = 2; i <= limit; i++) {
    if (sieve[i]) continue;
    out.push(BigInt(i));
    for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
  }
  return out;
})();
const WITNESSES = SMALL_PRIMES.slice(0, 13); // 2 … 41
// Sorenson–Webster (2017): below this bound a composite fails Miller–Rabin for one of the bases 2 … 41.
export const PROVEN_BELOW = 3317044064679887385961981n;

function powmod(base, exp, mod) {
  let result = 1n, b = base % mod, x = exp;
  while (x > 0n) {
    if (x & 1n) result = result * b % mod;
    b = b * b % mod;
    x >>= 1n;
  }
  return result;
}

/**
 * Miller–Rabin. With the bases 2 … 41 the answer is exact for n < PROVEN_BELOW; above that,
 * `extra()` supplies further bases drawn by the caller, and "true" means a strong probable
 * prime to all of them.
 */
export function isProbablePrime(n, extra = () => []) {
  if (n < 2n) return false;
  for (const p of SMALL_PRIMES) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  if (n < 4004001n) return true; // below 2001², with no factor up to 2000
  let d = n - 1n, s = 0;
  while (!(d & 1n)) { d >>= 1n; s++; }
  const passes = a => {
    let x = powmod(a, d, n);
    if (x === 1n || x === n - 1n) return true;
    for (let i = 1; i < s; i++) {
      x = x * x % n;
      if (x === n - 1n) return true;
    }
    return false;
  };
  return WITNESSES.every(passes) && (n < PROVEN_BELOW || extra().every(passes));
}

const clamp = (value, [lo, hi], fallback) => {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? Math.min(hi, Math.max(lo, number)) : fallback;
};

/** Settings from the address; anything missing or out of range falls back to a legal value. */
export function parseSettings(params) {
  const get = key => params?.get?.(key) ?? params?.[key];
  const mode = get('mode') === 'integer' ? 'integer' : 'primes';
  const unit = get('unit') === 'bits' ? 'bits' : 'digits';
  const range = GEN_LIMITS[unit];
  const fallback = unit === 'bits' ? [40, 53] : [GEN_DEFAULTS.min, GEN_DEFAULTS.max];
  let min = clamp(get('min'), range, fallback[0]);
  let max = clamp(get('max'), range, Math.max(min, fallback[1]));
  if (max < min) [min, max] = [max, min];
  return {
    mode, unit, min, max,
    k: mode === 'integer' ? 0 : clamp(get('k'), GEN_LIMITS.factors, GEN_DEFAULTS.k),
    count: clamp(get('count'), GEN_LIMITS.count, GEN_DEFAULTS.count),
    seed: String(get('seed') || '').slice(0, 40),
  };
}

/** The integers with exactly `size` digits (or bits), from 2 up. */
function interval(size, unit) {
  if (unit === 'bits') return [1n << BigInt(size - 1), (1n << BigInt(size)) - 1n];
  return [size === 1 ? 2n : 10n ** BigInt(size - 1), 10n ** BigInt(size) - 1n];
}

function randomPrime(rng, size, unit, taken) {
  const [lo, hi] = interval(size, unit);
  for (let tries = 0; ; tries++) {
    let candidate = rng.between(lo, hi);
    // Above 2 the interval starts at an even number and ends at an odd one, so stepping an even
    // draw up by one keeps the odd numbers, and with them the primes, equally likely.
    if (lo > 2n && !(candidate & 1n)) candidate += 1n;
    if (taken.has(candidate) && tries < 400) continue; // a tiny range may not hold k distinct primes
    if (isProbablePrime(candidate, () => Array.from({length: 12}, () => rng.between(2n, candidate - 2n)))) return candidate;
  }
}

const digitsOf = n => n.toString().length;
const bitsOf = n => n.toString(2).length;

/**
 * Problem number `index` of the batch fixed by `settings`. It depends only on the seed, the
 * settings other than `count`, and the index, so enlarging a batch keeps its earlier problems.
 */
export function generateProblem(settings, index = 0) {
  const {mode, unit, min, max, k, seed} = settings;
  const rng = stream([seed, mode, unit, min, max, k, index].join('/'));
  const size = () => Number(rng.between(BigInt(min), BigInt(max)));
  if (mode === 'integer') {
    const n = rng.between(...interval(size(), unit));
    return {index, mode, n, factors: null, digits: digitsOf(n), bits: bitsOf(n)};
  }
  const taken = new Set(), factors = [];
  for (let i = 0; i < k; i++) {
    const p = randomPrime(rng, size(), unit, taken);
    taken.add(p);
    factors.push(p);
  }
  factors.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const n = factors.reduce((product, p) => product * p, 1n);
  return {index, mode, n, factors, digits: digitsOf(n), bits: bitsOf(n)};
}

/**
 * A rough guide to which family of methods a problem calls for. The largest prime falls out as
 * the last cofactor, so the work is set by the second largest one; what is left above the reach
 * of the elliptic curve method has to be sieved. The thresholds are rules of thumb.
 */
export function difficulty(problem) {
  const {factors} = problem;
  if (!factors) return null;
  if (factors.length === 1) return {id: 'prime', label: tr('素数：做素性检验', 'Prime: run a primality test')};
  const hard = digitsOf(factors[factors.length - 2]);
  if (hard <= 7) return {id: 'trial', label: tr('试除量级', 'Trial division range')};
  if (hard <= 15) return {id: 'rho', label: tr('Pollard ρ 量级', 'Pollard ρ range')};
  if (hard <= 45) return {id: 'ecm', label: tr('椭圆曲线法量级', 'ECM range')};
  const rest = digitsOf(factors.filter(p => digitsOf(p) > 45).reduce((product, p) => product * p, 1n));
  if (rest <= 100) return {id: 'qs', label: tr('二次筛量级', 'Quadratic sieve range')};
  if (rest <= 250) return {id: 'nfs', label: tr('数域筛量级', 'Number field sieve range')};
  return {id: 'beyond', label: tr('超出公开分解记录', 'Beyond the public factoring record')};
}

const sizeText = (n, unit) => unit === 'bits'
  ? tr(`${bitsOf(n)} 比特`, `${bitsOf(n)} bits`)
  : tr(`${digitsOf(n)} 位`, `${digitsOf(n)} digits`);

/** One generated problem as a card. */
export function problemCardHTML(problem, settings) {
  const {n, factors, index} = problem, text = n.toString(), level = difficulty(problem);
  const answer = factors
    ? `<details class="gen-answer"><summary>${e(tr('看答案', 'Show the answer'))}</summary><ol>${factors.map(p => `<li><code>${p}</code> <span class="quiet">${e(sizeText(p, settings.unit))}</span></li>`).join('')}</ol><p class="quiet">${e(factors.length > 1
        ? tr(`N 是这 ${factors.length} 个素数的乘积，从小到大排列。`, `N is the product of these ${factors.length} primes, listed in increasing order.`)
        : tr('N 本身就是素数。', 'N itself is prime.'))}</p></details>`
    : `<p class="quiet gen-unknown">${e(tr('这是一个均匀随机的整数，分解事先不知道；它可能是素数，也多半带有小因子。', 'A uniformly random integer: its factorization is not known in advance. It may be prime, and it usually has small factors.'))}</p>`;
  return `<article class="gen-problem" data-n="${text}"><header><h3>${e(tr(`第 ${index + 1} 题`, `Problem ${index + 1}`))}</h3><div class="tag-row"><span class="tag">${e(tr(`${problem.digits} 位十进制`, `${problem.digits} decimal digits`))}</span><span class="tag">${e(tr(`${problem.bits} 比特`, `${problem.bits} bits`))}</span>${factors ? `<span class="tag">${e(factors.length === 1 ? tr('素数', 'prime') : tr(`${factors.length} 个素因子`, `${factors.length} prime factors`))}</span>` : ''}${level ? `<span class="tag ${level.id === 'beyond' ? 'pending' : 'direct'}" data-level="${level.id}">${e(level.label)}</span>` : ''}</div></header><p class="gen-n"><span class="gen-n-label">N =</span> <code>${text}</code></p><div class="gen-actions"><button type="button" class="text-button" data-gen-copy>${e(tr('复制 N', 'Copy N'))}</button><a class="text-link" href="${e(routeURL('/lab', {n: text}))}">${e(tr('载入实验页 →', 'Open in the lab →'))}</a></div>${answer}</article>`;
}

const number = (name, value, [lo, hi], label) => `<label>${e(label)}<input type="number" name="${name}" value="${value}" min="${lo}" max="${hi}" step="1" inputmode="numeric" required></label>`;
const choice = (name, value, pairs, label) => `<label>${e(label)}<select name="${name}">${pairs.map(([v, t]) => `<option value="${v}"${v === value ? ' selected' : ''}>${e(t)}</option>`).join('')}</select></label>`;

/** The random view of the problem bank: the settings form and an empty list that `bindRandomProblems` fills. */
export function randomProblemsHTML(params) {
  const s = parseSettings(params), range = GEN_LIMITS[s.unit], primes = s.mode === 'primes';
  const unitName = s.unit === 'bits' ? tr('比特', 'bits') : tr('十进制位', 'digits');
  const sizeOf = primes ? tr('每个素因子', 'each prime factor') : tr('N ', 'N');
  return `<section class="gen" data-gen data-settings="${e(JSON.stringify(s))}">
<form class="filters gen-form" data-gen-form>
${choice('mode', s.mode, [['primes', tr('指定素因子', 'Chosen prime factors')], ['integer', tr('完全随机的整数', 'Fully random integer')]], tr('出题方式', 'Kind of problem'))}
${primes ? number('k', s.k, GEN_LIMITS.factors, tr('素因子个数', 'Number of prime factors')) : ''}
${choice('unit', s.unit, [['digits', tr('十进制位', 'Decimal digits')], ['bits', tr('比特', 'Bits')]], tr('大小单位', 'Size unit'))}
${number('min', s.min, range, tr(`${sizeOf}最少`, `Smallest size of ${sizeOf}`))}
${number('max', s.max, range, tr(`${sizeOf}最多`, `Largest size of ${sizeOf}`))}
${number('count', s.count, GEN_LIMITS.count, tr('题数', 'Problems'))}
<label class="gen-seed">${e(tr('种子', 'Seed'))}<input name="seed" value="${e(s.seed)}" maxlength="40" spellcheck="false" autocomplete="off" placeholder="${e(tr('留空则随机', 'blank = random'))}"></label>
<button type="submit" class="button">${e(tr('按这些设置出题', 'Generate'))}</button>
<button type="button" class="button secondary" data-gen-again>${e(tr('换一批', 'New batch'))}</button>
</form>
<p class="quiet gen-note">${e(primes
    ? tr(`每道题取 ${s.k} 个${s.k > 1 ? '互不相同的' : ''}随机素数相乘；每个素数先在 ${s.min}–${s.max} ${unitName}里均匀取一个长度，再在这个长度的素数里均匀取。大小范围 ${range[0]}–${range[1]} ${unitName}，素因子 ${GEN_LIMITS.factors[0]}–${GEN_LIMITS.factors[1]} 个。`,
        `Each problem multiplies ${s.k} ${s.k > 1 ? 'distinct ' : ''}random prime${s.k > 1 ? 's' : ''}. For each prime a length is drawn uniformly from ${s.min}–${s.max} ${unitName}, then a prime uniformly among those of that length. Sizes may run from ${range[0]} to ${range[1]} ${unitName}, with ${GEN_LIMITS.factors[0]}–${GEN_LIMITS.factors[1]} prime factors.`)
    : tr(`每道题先在 ${s.min}–${s.max} ${unitName}里均匀取一个长度，再在这个长度的整数里均匀取一个。大小范围 ${range[0]}–${range[1]} ${unitName}。`,
        `For each problem a length is drawn uniformly from ${s.min}–${s.max} ${unitName}, then an integer uniformly among those of that length. Sizes may run from ${range[0]} to ${range[1]} ${unitName}.`))} ${e(tr('题目在浏览器里即时生成；同一个地址（设置加种子）总是得到同一批题。随机源只够出练习题，不要把这些数当密钥用。', 'Problems are made in the browser; the same address (settings plus seed) always gives the same batch. The random source is good enough for exercises only: do not use these numbers as keys.'))}</p>
<div class="gen-toolbar"><p class="result-count" role="status" data-gen-status></p><button type="button" class="text-button" data-gen-copy-all hidden>${e(tr('复制本批全部 N', 'Copy every N in this batch'))}</button></div>
<div class="gen-list" data-gen-list></div>
</section>`;
}

async function copy(text, button) {
  const label = button.dataset.label ||= button.textContent;
  try { await globalThis.navigator.clipboard.writeText(text); button.textContent = tr('已复制', 'Copied'); }
  catch { button.textContent = tr('复制失败，请手动选择', 'Copy failed: select it by hand'); }
  setTimeout(() => { if (button.isConnected) button.textContent = label; }, 1600);
}

/**
 * Fill the random view. Large primes take a moment each, so problems are made one per tick and
 * appear as they are ready; leaving the page stops the run. `navigate(path, params)` is the
 * application's router; `remember(path, params)` rewrites the address without rendering again.
 */
export function bindRandomProblems(root, {navigate, remember} = {}) {
  const panel = root?.querySelector?.('[data-gen]');
  if (!panel) return;
  const settings = JSON.parse(panel.dataset.settings), form = panel.querySelector('[data-gen-form]');
  const list = panel.querySelector('[data-gen-list]'), status = panel.querySelector('[data-gen-status]');
  const copyAll = panel.querySelector('[data-gen-copy-all]');
  const read = () => Object.fromEntries([...new FormData(form)].filter(([, value]) => value !== ''));
  const address = next => {
    const query = {view: 'random', mode: next.mode, unit: next.unit, min: next.min, max: next.max, count: next.count, seed: next.seed || newSeed()};
    if (next.mode === 'primes') query.k = next.k;
    return query;
  };
  const go = values => navigate?.('/competitions', address(parseSettings(values)));
  form.addEventListener('submit', ev => { ev.preventDefault(); if (form.reportValidity()) go(read()); });
  form.querySelector('[name=mode]').addEventListener('change', () => go(read()));
  form.querySelector('[name=unit]').addEventListener('change', () => {
    // Sizes in the old unit mean something else in the new one: start from that unit's defaults.
    const values = read(); delete values.min; delete values.max; go(values);
  });
  panel.querySelector('[data-gen-again]').addEventListener('click', () => { if (form.reportValidity()) go({...read(), seed: ''}); });
  panel.addEventListener('click', ev => {
    const button = ev.target.closest?.('[data-gen-copy]');
    if (button) copy(button.closest('[data-n]').dataset.n, button);
  });
  copyAll.addEventListener('click', () => copy([...list.querySelectorAll('[data-n]')].map(x => x.dataset.n).join('\n'), copyAll));
  if (!settings.seed) {
    // A bare address gets a seed written into it, so that it names this batch from now on.
    const query = address(settings);
    settings.seed = query.seed;
    form.querySelector('[name=seed]').value = query.seed;
    remember?.('/competitions', query);
  }
  const step = index => {
    if (!panel.isConnected) return;
    if (index >= settings.count) {
      status.textContent = tr(`${settings.count} 道题 · 种子 ${settings.seed} · 地址可以分享`, `${settings.count} problem${settings.count > 1 ? 's' : ''} · seed ${settings.seed} · the address can be shared`);
      copyAll.hidden = false;
      return;
    }
    status.textContent = tr(`正在生成第 ${index + 1}／${settings.count} 题…`, `Generating problem ${index + 1} of ${settings.count}…`);
    setTimeout(() => {
      if (!panel.isConnected) return;
      list.insertAdjacentHTML('beforeend', problemCardHTML(generateProblem(settings, index), settings));
      step(index + 1);
    }, 0);
  };
  step(0);
}
