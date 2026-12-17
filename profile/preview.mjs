// README.md 를 GitHub README 폭으로 라이트/다크 나란히 보여주는 preview.html 을 만듭니다.
import { readFile, writeFile } from 'node:fs/promises';
const here = new URL('./', import.meta.url);
const md = await readFile(new URL('../README.md', here), 'utf8');
async function side(mode) {
  let html = md.replace(/<!--[\s\S]*?-->/g, '').replace(/<details>[\s\S]*?<\/details>/g, '<details><summary><b>프로젝트와 경험 자세히 보기</b></summary><p>GitHub에서는 profile/details.md 내용이 여기에 펼쳐집니다.</p></details>')
    .replace(/<picture>.*?srcset="\.\/(profile\/cards\/[\w-]+)-dark\.svg".*?(width="[^"]+" alt="[^"]*").*?<\/picture>/g, `<img src="$1-${mode}.svg" $2>`);
  for (const [, f] of [...html.matchAll(/src="(profile\/[^"]+)"/g)]) html = html.replace(`"${f}"`, `"data:image/svg+xml;base64,${(await readFile(new URL(`../${f}`, here))).toString('base64')}"`);
  return `<section class="${mode}"><div>${html}</div></section>`;
}
await writeFile(new URL('preview.html', here), `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>프로필 미리보기</title><style>body{margin:0;font:16px/1.5 -apple-system,"Segoe UI","Noto Sans KR",sans-serif}nav{position:sticky;top:0;z-index:1;display:flex;gap:8px;padding:12px;background:#161b22}button{font:inherit;padding:6px 16px;border:1px solid #444c56;border-radius:6px;background:#21262d;color:#e6edf3;cursor:pointer}button[aria-pressed=true]{background:#e6edf3;color:#0d1117}section{padding:24px 12px;min-height:100vh}section>div{max-width:846px;margin:auto}p{margin:0 0 16px}img{max-width:100%;vertical-align:middle}.dark{background:#0d1117;color:#e6edf3}.light{background:#fff;color:#1f2328}details{margin-bottom:16px}body:not(.l) .light,body.l .dark{display:none}</style><body><nav><button aria-pressed="true" onclick="t(0)">다크</button><button aria-pressed="false" onclick="t(1)">라이트</button></nav>${await side('dark')}${await side('light')}<script>function t(l){document.body.classList.toggle('l',!!l);document.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===l))}</script></body></html>`);
console.log('profile/preview.html 을 브라우저로 여세요.');
