// Netlify Function: admin API for the site (login + edit posts/projects).
//
// It runs on Netlify's servers, never in the browser. Secrets come from the
// site's environment variables (Netlify > Site configuration > Environment):
//   ADMIN_USER           user name for the admin panel
//   ADMIN_PASSWORD       the password (or, instead, ADMIN_PASSWORD_HASH generated on admin.html)
//   GITHUB_TOKEN         fine-grained token: this repository only, Contents = Read and write
//   SESSION_SECRET       optional; derived from the values above when missing
//   GITHUB_REPO          optional, default "TiagoOlivoto/tiagoolivoto"
//   GITHUB_BRANCH        optional, default "master"
//
// Edits are committed to GitHub; Netlify then rebuilds the site (about 1 min).
// Only standard Web APIs are used (fetch, crypto.subtle), no dependencies.

// Web Crypto is a global only from Node 19 on; on Node 18 take it from node:crypto
const crypto = globalThis.crypto?.subtle ? globalThis.crypto : (await import("node:crypto")).webcrypto;

const SESSION_HOURS = 8;
const EDITABLE = new Set(["posts.json", "projects.json"]);
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

// values pasted in the Netlify UI may carry spaces/line breaks (or quotes): strip them
const env = (k) => {
  let v = globalThis.Netlify?.env?.get?.(k);
  if (v === undefined || v === null || v === "") v = typeof process !== "undefined" ? process.env[k] : undefined;
  return typeof v === "string" ? v.trim().replace(/^["']|["']$/g, "") : v;
};

const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- encoding helpers ----------
const bytesToB64 = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const b64ToBytes = (b64) => Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0));
const b64url = (bytes) => bytesToB64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s) => b64ToBytes(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));

// constant-time comparison of two byte arrays
const sameBytes = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
};

// ---------- password + session ----------
export async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

// stored hash: "pbkdf2:<iterations>:<salt b64>:<hash b64>" (":" or the older "$" separators)
export async function verifyPassword(password, stored) {
  const parts = String(stored || "").split(/[$:]/);
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = parseInt(parts[1], 10);
  if (!(iterations >= 100000)) return false;
  const got = await pbkdf2(password, b64ToBytes(parts[2]), iterations);
  return sameBytes(got, b64ToBytes(parts[3]));
}

const sha256 = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));

// ADMIN_PASSWORD (plain, simplest; wins when both exist) or ADMIN_PASSWORD_HASH (PBKDF2)
async function passwordMatches(input) {
  const plain = env("ADMIN_PASSWORD");
  // compare digests so the comparison takes the same time for any input length
  if (plain) return sameBytes(await sha256(input), await sha256(plain));
  return verifyPassword(input, env("ADMIN_PASSWORD_HASH"));
}

// SESSION_SECRET is optional: without it, derive one from the other secrets
// (changing the password or the token then logs everybody out, which is fine)
async function sessionSecret() {
  const s = env("SESSION_SECRET");
  if (s) return s;
  const d = await sha256(`session|${env("GITHUB_TOKEN")}|${env("ADMIN_PASSWORD_HASH") || env("ADMIN_PASSWORD")}`);
  return bytesToB64(d);
}

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

export async function makeToken(user, secret, now = Date.now()) {
  const payload = b64url(enc.encode(JSON.stringify({ u: user, exp: now + SESSION_HOURS * 3600e3 })));
  return `${payload}.${b64url(await hmac(secret, payload))}`;
}

export async function checkToken(token, secret, now = Date.now()) {
  const [payload, sig] = String(token || "").split(".");
  if (!payload || !sig || !secret) return null;
  if (!sameBytes(fromB64url(sig), await hmac(secret, payload))) return null;
  const data = JSON.parse(dec.decode(fromB64url(payload)));
  return data.exp > now ? data : null;
}

// ---------- GitHub contents API ----------
function gh(path, init = {}) {
  const repo = env("GITHUB_REPO") || "TiagoOlivoto/tiagoolivoto";
  return fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env("GITHUB_TOKEN")}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "site-admin",
      ...(init.headers || {}),
    },
  });
}

async function readFile(path) {
  const branch = env("GITHUB_BRANCH") || "master";
  const r = await gh(`${path}?ref=${encodeURIComponent(branch)}`);
  if (r.status === 404) return { text: null, sha: null };
  if (!r.ok) throw new HttpError(502, `GitHub: ${r.status} ao ler ${path}`);
  const j = await r.json();
  return { text: dec.decode(b64ToBytes(j.content || "")), sha: j.sha };
}

async function writeFile(path, bytes, sha, message) {
  const branch = env("GITHUB_BRANCH") || "master";
  const body = { message, content: bytesToB64(bytes), branch };
  if (sha) body.sha = sha;
  const r = await gh(path, { method: "PUT", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
  if (r.status === 409 || r.status === 422) {
    throw new HttpError(409, "O arquivo foi alterado em outro lugar desde que você o abriu. Recarregue o painel e tente de novo.");
  }
  if (!r.ok) throw new HttpError(502, `GitHub: ${r.status} ao salvar ${path}`);
  const j = await r.json();
  return { sha: j.content?.sha, commit: j.commit?.sha };
}

// ---------- validation ----------
function validatePosts(data) {
  if (!Array.isArray(data)) throw new HttpError(400, "posts.json deve ser uma lista.");
  const ids = new Set();
  for (const p of data) {
    if (!p || typeof p !== "object") throw new HttpError(400, "Post inválido.");
    if (!Number.isInteger(p.id) || ids.has(p.id)) throw new HttpError(400, `ID de post inválido ou repetido: ${p.id}`);
    ids.add(p.id);
    if (!p.title_pt && !p.title_en) throw new HttpError(400, `O post ${p.id} precisa de um título.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || "")) throw new HttpError(400, `Data inválida no post ${p.id} (use AAAA-MM-DD).`);
  }
}

function validateProjects(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new HttpError(400, "projects.json deve ser um objeto.");
  if (data.overrides && (typeof data.overrides !== "object" || Array.isArray(data.overrides))) throw new HttpError(400, "overrides inválido.");
  if (data.custom && !Array.isArray(data.custom)) throw new HttpError(400, "custom deve ser uma lista.");
  for (const c of data.custom || []) if (!c.id || !c.title) throw new HttpError(400, "Todo projeto próprio precisa de id e título.");
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const json = (status, obj) => new Response(JSON.stringify(obj), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

// ---------- handler ----------
export default async function handler(req) {
  try {
    if (req.method !== "POST") return json(405, { error: "Use POST." });
    for (const k of ["ADMIN_USER", "GITHUB_TOKEN"]) {
      if (!env(k)) return json(500, { error: `Variável de ambiente ${k} não configurada no Netlify.` });
    }
    if (!env("ADMIN_PASSWORD") && !env("ADMIN_PASSWORD_HASH")) {
      return json(500, { error: "Variável de ambiente ADMIN_PASSWORD não configurada no Netlify." });
    }
    const body = await req.json().catch(() => ({}));
    const secret = await sessionSecret();

    // TEMPORARY diagnostic (remove after the login works): which variables the
    // function sees (yes/no only) and whether user/password match, separately
    if (body.action === "diag") {
      await new Promise((r) => setTimeout(r, 1200));
      const seen = {};
      for (const k of ["ADMIN_USER", "ADMIN_PASSWORD", "ADMIN_PASSWORD_HASH", "SESSION_SECRET", "GITHUB_TOKEN", "GITHUB_REPO", "GITHUB_BRANCH"]) seen[k] = !!env(k);
      const userOk = String(body.user || "").trim().toLowerCase() === env("ADMIN_USER").toLowerCase();
      const passOk = await passwordMatches(String(body.password || ""));
      const raw = typeof process !== "undefined" ? process.env.ADMIN_PASSWORD : undefined;
      return json(200, {
        seen, userOk, passOk,
        passwordSource: env("ADMIN_PASSWORD") ? "ADMIN_PASSWORD" : "ADMIN_PASSWORD_HASH",
        passwordLen: (env("ADMIN_PASSWORD") || "").length, inputLen: String(body.password || "").length,
        rawDiffers: raw !== undefined && raw !== env("ADMIN_PASSWORD"),
        node: typeof process !== "undefined" ? process.version : "?",
      });
    }

    if (body.action === "login") {
      // user name: ignore surrounding spaces and letter case (e-mail addresses)
      const userOk = sameBytes(enc.encode(String(body.user || "").trim().toLowerCase()), enc.encode(env("ADMIN_USER").toLowerCase()));
      const passOk = await passwordMatches(String(body.password || ""));
      if (!userOk || !passOk) {
        await new Promise((r) => setTimeout(r, 1200)); // slows down password guessing
        return json(401, { error: "Usuário ou senha incorretos." });
      }
      return json(200, { token: await makeToken(env("ADMIN_USER"), secret), hours: SESSION_HOURS });
    }

    const auth = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const session = await checkToken(auth, secret);
    if (!session) return json(401, { error: "Sessão expirada. Entre novamente." });

    if (body.action === "load") {
      const out = {};
      for (const f of EDITABLE) out[f] = await readFile(f);
      return json(200, out);
    }

    if (body.action === "save") {
      if (!EDITABLE.has(body.file)) throw new HttpError(400, "Arquivo não permitido.");
      const data = body.data;
      if (body.file === "posts.json") validatePosts(data); else validateProjects(data);
      const text = JSON.stringify(data, null, 2) + "\n";
      const res = await writeFile(body.file, enc.encode(text), body.sha, body.message || `Admin: atualiza ${body.file}`);
      return json(200, res);
    }

    if (body.action === "upload") {
      const name = String(body.name || "").toLowerCase();
      if (!/^[a-z0-9][a-z0-9-]{0,60}\.(webp|jpg|jpeg|png)$/.test(name)) throw new HttpError(400, "Nome de imagem inválido.");
      const bytes = b64ToBytes(String(body.content || ""));
      if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw new HttpError(400, "Imagem vazia ou maior que 3 MB.");
      const path = `imgs/posts/${name}`;
      const existing = await readFile(path).catch(() => ({ sha: null }));
      const res = await writeFile(path, bytes, existing.sha, `Admin: imagem ${name}`);
      return json(200, { path, ...res });
    }

    return json(400, { error: "Ação desconhecida." });
  } catch (e) {
    if (!e.status) console.error("admin function error:", e);   // shows in Netlify > Logs > Functions
    return json(e.status || 500, { error: e.status ? e.message : `Erro interno no servidor: ${e.message || e}` });
  }
}

export const config = { path: "/api/admin" };
