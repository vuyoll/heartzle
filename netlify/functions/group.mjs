// Friends board for Loop. Stores only group codes, names, and today's Loop times.
// Actions (POST JSON): create | board | post
import { getStore } from "@netlify/blobs";

const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
const SIZES = [5, 6, 7, 8, 9];
const DAY_MS = 86400000;
const EXPIRE_MS = 30 * DAY_MS;
const MAX_MEMBERS = 50;

const json = (o, status = 200) => Response.json(o, { status });
const today = () => new Date().toISOString().slice(0, 10);
const cleanName = s => String(s || "").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim().slice(0, 20);
const cleanCode = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);

function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let c = "";
  for (const b of bytes) c += LETTERS[b % LETTERS.length];
  return c;
}

async function load(store, code) {
  if (!code) return null;
  const raw = await store.get(code);
  if (!raw) return null;
  const g = JSON.parse(raw);
  if (Date.now() - g.last > EXPIRE_MS) { await store.delete(code); return null; }
  return g;
}

function boardFor(g) {
  const d = today();
  const rows = Object.values(g.results).filter(r => r.d === d);
  const sizes = {};
  for (const n of SIZES) {
    sizes[n] = rows
      .filter(r => r.n === n)
      .sort((a, b) => a.s - b.s || a.k - b.k || a.name.localeCompare(b.name))
      .slice(0, 30)
      .map(({ name, s, k }) => ({ name, s, k }));
  }
  return { code: g.code, day: d, sizes };
}

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let body;
  try { body = await req.json(); } catch { return new Response("Bad request", { status: 400 }); }
  const store = getStore("groups");

  if (body.action === "create") {
    let code = newCode();
    for (let i = 0; i < 5 && (await store.get(code)); i++) code = newCode();
    const g = { code, created: Date.now(), last: Date.now(), results: {} };
    await store.set(code, JSON.stringify(g));
    return json({ code, board: boardFor(g) });
  }

  const code = cleanCode(body.code);
  const g = await load(store, code);
  if (!g) return json({ error: "not-found" }, 404);

  if (body.action === "board") return json({ board: boardFor(g) });

  if (body.action === "post") {
    const name = cleanName(body.name);
    const n = +body.n, s = Math.round(+body.s), k = Math.round(+body.k);
    if (!name) return json({ error: "name" }, 400);
    if (!SIZES.includes(n) || !(s > 0 && s <= 86400) || !(k >= 0 && k <= 999)) return json({ error: "result" }, 400);
    const d = today();
    // Drop results from earlier days so the stored group stays small.
    for (const key of Object.keys(g.results)) if (g.results[key].d !== d) delete g.results[key];
    const people = new Set(Object.values(g.results).map(r => r.name.toLowerCase()));
    if (!people.has(name.toLowerCase()) && people.size >= MAX_MEMBERS) return json({ error: "full" }, 409);
    const key = `${d}|${n}|${name.toLowerCase()}`;
    const old = g.results[key];
    // Keep each person's best time per size per day.
    if (!old || s < old.s || (s === old.s && k < old.k)) g.results[key] = { d, n, name, s, k };
    g.last = Date.now();
    await store.set(code, JSON.stringify(g));
    return json({ board: boardFor(g) });
  }

  return json({ error: "action" }, 400);
};
