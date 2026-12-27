import { supabase } from "@/lib/supabase";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (
    !cronSecret ||
    request.headers.get("authorization") !== `Bearer ${cronSecret}`
  ) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { error } = await supabase.from("leaves").select("id").limit(1);
  if (error) {
    console.error("Supabase keepalive query failed:", error);
    return Response.json(
      { error: "Supabase keepalive query failed" },
      { status: 500 }
    );
  }

  return Response.json({ ok: true });
}
