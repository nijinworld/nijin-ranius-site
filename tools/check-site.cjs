// 公開の前に必ず通すチェック。1つでも「だめ」があれば、終了コード 1 で止まります。
//   node tools/check-site.cjs
// 見ること：
//   - サイトの中のリンク・画像・CSS・JS が、ファイルとしてあるか（無い＝リンク切れ）
//   - WordPress の API・管理画面の住所が残っていないか
//   - どのページにも <title> と canonical（ranius.nijin.co.jp のページ）があるか
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', 'site');
const HOST = 'https://ranius.nijin.co.jp';
const redirects = fs.readFileSync(path.join(__dirname, '..', 'nginx', 'redirects.conf'), 'utf8');
const redirectFrom = new Set([...redirects.matchAll(/^\s+"(\/[^"]*)"\s+"[^"]+";/gm)].map(m => m[1]));

function walk(d, o = []) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p, o) : o.push(p); } return o; }
const files = walk(ROOT);
const exists = new Set(files.map(f => '/' + path.relative(ROOT, f).split(path.sep).join('/')));
function resolves(u) {
  let p = u.split('#')[0].split('?')[0];
  if (!p || p === '/') return true;
  if (/^\/(wp-admin|wp-login\.php|xmlrpc\.php|feed)(\/|$)/.test(p) || /\/feed\/?$/.test(p)) return true; // nginx が 404・転送で答える
  try { p = decodeURI(p); } catch { /* そのまま */ }
  if (exists.has(p)) return true;
  if (exists.has(p.replace(/\/?$/, '/') + 'index.html')) return true;
  if (redirectFrom.has(p) || redirectFrom.has(p.replace(/\/?$/, '/')) || redirectFrom.has(encodeURI(p))) return true;
  return false;
}
const problems = {};
const add = (kind, file, detail) => { (problems[kind] = problems[kind] || []).push(`${file}: ${detail}`); };
let pages = 0;
for (const f of files.filter(f => f.endsWith('.html'))) {
  const rel = '/' + path.relative(ROOT, f).split(path.sep).join('/');
  if (rel.startsWith('/wp-content/') || rel.startsWith('/wp-includes/')) continue;
  const h = fs.readFileSync(f, 'utf8');
  pages++;
  if (rel === '/404.html') continue;
  if (!/<title>[^<]+<\/title>/.test(h)) add('タイトルが無い', rel, '');
  const canon = (h.match(/<link rel=["']canonical["'] href=["']([^"']+)["']/) || [])[1];
  const noindex = /<meta name=['"]robots['"][^>]*noindex/i.test(h); // 検索に出さないページ（投稿者の一覧など）は canonical が無くてよい
  if (!canon) { if (!noindex) add('canonical が無い', rel, ''); }
  else if (!canon.startsWith(HOST + '/')) add('canonical がほかのサイト', rel, canon);
  else if (!resolves(canon.slice(HOST.length))) add('canonical の行き先が無い', rel, canon);
  if (/wp-json|admin-ajax|wp-login/.test(h)) add('WordPress の API が残っている', rel, (h.match(/.{0,40}(wp-json|admin-ajax|wp-login).{0,20}/) || [''])[0]);
  for (const m of h.matchAll(/\b(?:href|src|data-src)=["'](\/[^"'\s]*)["']/g)) {
    if (m[1].startsWith('//')) continue;
    if (!resolves(m[1].replace(/&amp;/g, '&'))) add('リンク切れ（サイトの中）', rel, m[1]);
  }
  for (const m of h.matchAll(/\b(?:srcset|data-srcset)=["']([^"']+)["']/g)) {
    for (const part of m[1].split(',')) { const u = part.trim().split(/\s+/)[0]; if (u.startsWith('/') && !u.startsWith('//') && !resolves(u)) add('画像切れ（srcset）', rel, u); }
  }
  // ほかの NIJIN のサイト（*.nijin.co.jp）の WordPress の画像を直に使わない（WordPress を消すと切れる。2026-12-08 に起業塾で起きた）。
  // 見つかったら：画像を site/images/ext/<ホスト>/wp-content/… に置いて node tools/after-sync-localize-ext-images.cjs
  const self = HOST.replace(/^https?:\/\//, '');
  for (const m of h.matchAll(/(?:https?:)?(?:\/\/|\\\/\\\/)((?:[a-z0-9-]+\.)?nijin\.co\.jp)(?:\/|\\\/)wp-content(?:\/|\\\/)[^"'\s)<>,]+?\.(?:jpe?g|png|webp|gif|svg)/g)) {
    if (m[1] !== self) add('ほかのサイトの WordPress の画像を直に使っている', rel, m[0].replace(/\\\//g, '/'));
  }
}
let bad = 0;
for (const [kind, list] of Object.entries(problems)) {
  bad += list.length;
  console.log(`\n■ ${kind}：${list.length}件`);
  for (const line of [...new Set(list)].slice(0, 15)) console.log('  ' + line);
}
console.log(`\nページ ${pages}・ファイル ${files.length}・だめ ${bad}件`);
process.exit(bad ? 1 : 0);
