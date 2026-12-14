// Gera o site em public/ (roda no Netlify a cada publicação; sem dependências).
//
//   node scripts/build.mjs
//
// A partir dos mesmos .html da raiz, cria uma versão pronta por idioma:
//   /           português      /en/ inglês      /es/ espanhol
// e uma página por post: /posts/<slug>/, /en/posts/<slug>/, /es/posts/<slug>/.
// Também gera sitemap.xml, rss.xml e a página de formulário do Netlify.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const SITE = "https://olivoto.com.br";
const OUT = "public";
const LANGS = ["pt", "en", "es"];
const HTML_LANG = { pt: "pt-BR", en: "en", es: "es" };
const OG_LOCALE = { pt: "pt_BR", en: "en_US", es: "es_ES" };
const DEFAULT_IMAGE = "https://avatars.githubusercontent.com/TiagoOlivoto?s=600";

// key: prefixo das chaves <key>page-title e <key>meta-description em translations.json
const PAGES = [
  { file: "index.html", key: "" },
  { file: "publicacoes.html", key: "publications-" },
  { file: "projetos.html", key: "projects-" },
  { file: "posts.html", key: "posts-" },
  { file: "politica-de-privacidade.html", key: "privacy-" },
];
const PAGE_FILES = new Set(PAGES.map((p) => p.file));

const read = (f) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const write = (f, text) => {
  const dest = path.join(OUT, f);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, text);
};
const esc = (s) => String(s ?? "").replace(/&(?!#?\w+;)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const T = JSON.parse(read("translations.json"));
const footer = read("footer.html");
const now = new Date().toISOString();

// ---------- endereços ----------
const prefix = (lang) => (lang === "pt" ? "/" : `/${lang}/`);
const pageUrl = (file, lang) => prefix(lang) + (file === "index.html" ? "" : file);
const postUrl = (slug, lang) => `${prefix(lang)}posts/${slug}/`;

// Links relativos -> absolutos; páginas do site -> versão no idioma
function fixLinks(html, lang) {
  return html.replace(/(\s(?:href|src)=")(?![a-z][a-z0-9+.-]*:|\/|#|")([^"]+)"/gi, (_, attr, url) => {
    const [, file, rest] = url.match(/^([^?#]*)(.*)$/s);
    return `${attr}${PAGE_FILES.has(file) ? pageUrl(file, lang) + rest : "/" + url}"`;
  });
}

// ---------- tradução do HTML ----------
// Troca o conteúdo do elemento cuja tag de abertura começa em `start`
function replaceInner(html, start, inner) {
  const open = html.slice(start).match(/^<([a-z0-9]+)(?:"[^"]*"|[^">])*>/i);
  const from = start + open[0].length;
  const tags = new RegExp(`<(/?)${open[1]}\\b(?:"[^"]*"|[^">])*>`, "gi");
  tags.lastIndex = from;
  for (let depth = 1, m; (m = tags.exec(html)); ) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return { html: html.slice(0, from) + inner + html.slice(m.index), end: from + inner.length };
  }
  throw new Error(`Tag <${open[1]}> sem fechamento: ${open[0].slice(0, 80)}`);
}

function setAttr(tag, name, value) {
  const attr = ` ${name}="${esc(value)}"`;
  const re = new RegExp(`\\s${name}="[^"]*"`);
  return re.test(tag) ? tag.replace(re, () => attr) : tag.replace(/\s*\/?>$/, (end) => attr + end);
}

function translate(html, lang) {
  const t = T[lang];
  for (const [data, attr] of [["data-key-placeholder", "placeholder"], ["data-key-title", "title"], ["data-key-aria-label", "aria-label"]]) {
    html = html.replace(new RegExp(`<[a-z0-9]+\\b(?:"[^"]*"|[^">])*\\s${data}="([^"]+)"(?:"[^"]*"|[^">])*>`, "gi"),
      (tag, key) => (t[key] ? setAttr(tag, attr, t[key]) : tag));
  }
  const keyed = /<[a-z0-9]+\b(?:"[^"]*"|[^">])*?\sdata-key="([^"]+)"/gi;
  for (let m; (m = keyed.exec(html)); ) {
    if (!t[m[1]]) continue;
    const r = replaceInner(html, m.index, t[m[1]]);
    html = r.html;
    keyed.lastIndex = r.end;
  }
  return html;
}

// Só na página inicial em português: quem chega de fora vai para o idioma que já
// escolheu (langChoice) ou o do navegador. Feito no navegador porque o cache do
// Netlify ignora o cookie de idioma e misturaria visitantes. Robôs de busca ficam.
const LANGUAGE_REDIRECT = `<script>(function () {
  if (/bot|crawl|spider|slurp|lighthouse|preview|facebookexternalhit|whatsapp/i.test(navigator.userAgent)) return;
  if (document.referrer.indexOf(location.origin + "/") === 0) return;
  var lang; try { lang = localStorage.getItem("langChoice"); } catch (e) {}
  lang = lang || navigator.language.slice(0, 2).toLowerCase();
  if (lang === "en" || lang === "es") location.replace("/" + lang + "/" + location.search + location.hash);
})();</script>`;

// ---------- montagem de uma página ----------
function finish(html, { lang, title, description, keywords, urls, type = "website", image = DEFAULT_IMAGE, jsonLd, feed = true }) {
  const langs = LANGS.filter((l) => urls[l]);
  const head = [
    `<link rel="canonical" href="${SITE}${urls[lang]}">`,
    ...(langs.length > 1 ? langs.map((l) => `<link rel="alternate" hreflang="${HTML_LANG[l]}" href="${SITE}${urls[l]}">`) : []),
    ...(langs.length > 1 ? [`<link rel="alternate" hreflang="x-default" href="${SITE}${urls.pt || urls.en || urls[langs[0]]}">`] : []),
    ...(feed ? [`<link rel="alternate" type="application/rss+xml" title="Tiago Olivoto — Posts" href="${prefix(lang)}rss.xml">`] : []),
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:site_name" content="Tiago Olivoto">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${SITE}${urls[lang]}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    `<meta property="og:locale" content="${OG_LOCALE[lang]}">`,
    ...langs.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`),
    `<meta name="twitter:card" content="${image === DEFAULT_IMAGE ? "summary" : "summary_large_image"}">`,
    ...(jsonLd ? [`<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>`] : []),
  ];

  // rodapé já embutido: dispensa o fetch("footer.html") de cada página
  html = html.replace(/<div id="footer-placeholder"><\/div>\s*<script>[\s\S]*?<\/script>/, () => footer);
  html = translate(html, lang);
  html = html
    .replace(/[ \t]*<link rel="canonical"[^>]*>\n?/g, "")
    .replace(/[ \t]*<meta (?:property="og:|name="twitter:)[^>]*>\n?/g, "")
    .replace(/<title[^>]*>[\s\S]*?<\/title>/, () => `<title id="page-title">${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" id="meta-description" content="${esc(description)}">`)
    .replace(/<meta name="keywords"[^>]*>/, (m) => (keywords ? `<meta name="keywords" id="meta-keywords" content="${esc(keywords)}">` : m))
    .replace(/<html[^>]*>/, () => `<html lang="${HTML_LANG[lang]}" data-lang="${lang}" data-updated="${now}">`)
    .replace("</head>", () => `    ${head.join("\n    ")}\n</head>`)
    .replace(/<span class="lang-(pt|en|es)[^>]*>\w+<\/span>/g, (m, l) =>
      !urls[l] ? "" : `<span class="lang-${l}${l === lang ? " active" : ""}" onclick="setLanguage('${l}')">${l.toUpperCase()}</span>`);
  if (urls[lang] === "/") html = html.replace(/<meta charset="UTF-8">/i, (m) => `${m}\n    ${LANGUAGE_REDIRECT}`);
  return fixLinks(html, lang);
}

// ---------- posts ----------
const slugify = (s) => plain(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-+|-+$/g, "");

const used = new Set();
const posts = JSON.parse(read("posts.json")).sort((a, b) => a.id - b.id).map((p) => {
  let slug = slugify(p.slug || p.title_pt || p.title_en || p.title_es) || `post-${p.id}`;
  if (used.has(slug)) slug += `-${p.id}`;
  used.add(slug);
  // só existe página nos idiomas em que o post foi escrito
  const written = LANGS.filter((l) => p[`title_${l}`] && plain(p[`content_${l}`]));
  const langs = written.length ? written : LANGS.filter((l) => p[`title_${l}`]);
  const own = Object.fromEntries(langs.map((l) => [l, postUrl(slug, l)]));
  const urls = Object.fromEntries(LANGS.map((l) => [l, own[l] || own.en || own.pt || own.es]));
  return { ...p, slug, langs, own, urls };
}).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

// O HTML dos posts vem das funções do próprio posts.js, com um navegador de mentira
const browser = vm.createContext({
  console, setTimeout, window: { translations: T, posts }, location: new URL(SITE),
  document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, body: { id: "" } },
});
vm.runInContext(read("posts.js"), browser);
vm.runInContext("allPosts = window.posts", browser);
const render = (fn, lang, post) => {
  Object.assign(browser.window, { currentLang: lang, arg: post });
  return vm.runInContext(`${fn}(window.arg)`, browser);
};

const absolute = (url) => (!url ? DEFAULT_IMAGE : /^https?:/.test(url) ? url : `${SITE}/${url.replace(/^\//, "")}`);

// ---------- geração ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of ["admin.html", "admin.js", "admin.css", "utils.js", "posts.js", "style.css", "translations.json",
  "fallback-data.json", "projects.json", "robots.txt",
  "googlef098ce961912faac.html" /* verificação do Google Search Console: não remover */]) fs.copyFileSync(f, path.join(OUT, f));
fs.cpSync("imgs", path.join(OUT, "imgs"), { recursive: true });

const sitemap = [];
const addToSitemap = (urls, lastmod) => {
  const langs = LANGS.filter((l) => urls[l]);
  for (const l of langs) {
    sitemap.push(`  <url><loc>${SITE}${urls[l]}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}` +
      langs.map((a) => `<xhtml:link rel="alternate" hreflang="${HTML_LANG[a]}" href="${SITE}${urls[a]}"/>`).join("") + "</url>");
  }
};

for (const { file, key } of PAGES) {
  const source = read(file);
  const urls = Object.fromEntries(LANGS.map((l) => [l, pageUrl(file, l)]));
  for (const lang of LANGS) {
    const t = T[lang];
    for (const k of ["page-title", "meta-description"]) if (!t[key + k]) throw new Error(`Falta "${key + k}" (${lang}) em translations.json`);
    let html = source;
    const grid = html.match(/<div(?:"[^"]*"|[^">])*\sid="posts-grid"/);
    if (grid && posts.length) {
      const shown = file === "index.html" ? posts.slice(0, 3) : posts;
      html = replaceInner(html, grid.index, shown.map((p) => render("renderPostCard", lang, p)).join("")).html;
    }
    write(pageUrl(file, lang).replace(/\/$/, "/index.html"),
      finish(html, { lang, urls, title: t[key + "page-title"], description: t[key + "meta-description"], keywords: t[key + "meta-keywords"] }));
  }
  addToSitemap(urls);
}

const postTemplate = read("post.html");
for (const p of posts) {
  for (const lang of p.langs) {
    const title = plain(p[`title_${lang}`]);
    const description = plain(p[`excerpt_${lang}`]) || plain(p[`content_${lang}`]).slice(0, 160);
    const image = absolute(p.image);
    const main = postTemplate.indexOf('<main id="post-content"');
    const html = replaceInner(postTemplate, main, render("renderFullPost", lang, p)).html
      .replace('<main id="post-content"', '<main id="post-content" data-static')
      .replace(/[ \t]*<link rel="preload"[^>]*posts\.json[^>]*>\n?/, "");
    write(`${p.own[lang]}index.html`, finish(html, {
      lang, urls: p.own, title: `${title} — Tiago Olivoto`, description, type: "article", image,
      jsonLd: {
        "@context": "https://schema.org", "@type": "BlogPosting", headline: title, description, image,
        datePublished: p.date, inLanguage: HTML_LANG[lang], mainEntityOfPage: SITE + p.own[lang], keywords: (p.tags || []).join(", "),
        author: { "@type": "Person", name: "Tiago Olivoto", url: `${SITE}/` },
      },
    }));
  }
  addToSitemap(p.own, p.date);
}

// post.html?id=N (endereço antigo e botão "Ver" do admin) leva à página nova
write("post.html", fixLinks(postTemplate.replace("</head>", '    <meta name="robots" content="noindex">\n</head>')
  .replace(/<div id="footer-placeholder"><\/div>\s*<script>[\s\S]*?<\/script>/, () => footer), "pt"));

// índice usado pela busca e pelos cards: sem o texto completo dos posts
write("posts.json", JSON.stringify(posts.map((p) => Object.fromEntries(
  Object.entries(p).filter(([k]) => !/^(content_|langs$|own$)/.test(k))))));

for (const lang of LANGS) {
  const items = posts.filter((p) => p.own[lang]).slice(0, 30).map((p) => `
    <item><title>${esc(plain(p[`title_${lang}`]))}</title><link>${SITE}${p.own[lang]}</link><guid>${SITE}${p.own[lang]}</guid>` +
    `<pubDate>${new Date(`${p.date}T12:00:00Z`).toUTCString()}</pubDate><description>${esc(plain(p[`excerpt_${lang}`]))}</description></item>`);
  write(`${prefix(lang)}rss.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
    <title>Tiago Olivoto — Posts</title><link>${SITE}${pageUrl("posts.html", lang)}</link>
    <description>${esc(T[lang]["posts-meta-description"])}</description><language>${HTML_LANG[lang]}</language>${items.join("")}
</channel></rss>\n`);
}

write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap.join("\n")}
</urlset>\n`);

// Alvo dos envios do formulário de contato
write("__forms.html", `<!DOCTYPE html><html lang="pt-BR"><head><meta name="robots" content="noindex"><title>Formulário</title></head><body>
<form name="contact" method="POST" data-netlify="true" netlify-honeypot="bot-field" hidden>
<input name="bot-field"><input name="name"><input type="email" name="email"><input name="subject"><textarea name="message"></textarea>
</form></body></html>\n`);

console.log(`Site gerado: ${PAGES.length} páginas e ${posts.length} posts em ${LANGS.length} idiomas.`);
