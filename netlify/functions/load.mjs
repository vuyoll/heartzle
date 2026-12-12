// Returns the stored puzzle for an id: { "data": "..." }.
import { getStore } from "@netlify/blobs";

export default async (req) => {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[a-z0-9]{6,12}$/i.test(id)) {
    return new Response("Not found", { status: 404 });
  }
  const data = await getStore("puzzles").get(id);
  if (!data) {
    return new Response("Not found", { status: 404 });
  }
  return Response.json({ data });
};
