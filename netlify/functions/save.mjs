// Stores one puzzle and returns a short id, e.g. { "id": "x7k2m9qa" }.
import { getStore } from "@netlify/blobs";

const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let id = "";
  for (const b of bytes) id += LETTERS[b % LETTERS.length];
  return id;
}

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  let body;
  try {
    body = await req.json();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const data = typeof body.data === "string" ? body.data : "";
  if (!data || data.length > 1500000) {
    return new Response("Empty or too large", { status: 413 });
  }
  const store = getStore("puzzles");
  const id = newId();
  await store.set(id, data);
  return Response.json({ id });
};
