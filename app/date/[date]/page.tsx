"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { supabase } from "@/lib/supabase";

type Leave = { id: number; member_name: string };

function DatePageContent() {
  const { date } = useParams<{ date: string }>();
  const [members, setMembers] = useState<Leave[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("leaves")
      .select("id, member_name")
      .eq("leave_date", date)
      .order("created_at");
    setMembers(data ?? []);
    setLoading(false);
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  async function requestLeave() {
    const trimmed = name.trim();
    if (!trimmed) {
      setMessage("Please enter your name.");
      return;
    }
    const { error } = await supabase
      .from("leaves")
      .insert({ member_name: trimmed, leave_date: date });

    if (error) {
      console.error("Error inserting leave:", error);
      setMessage(
        error.code === "23505"
          ? "You already reserved this date."
          : "Something went wrong. Try again."
      );
      return;
    }
    setName("");
    setMessage("Leave requested!");
    load();
  }

  async function removeLeave(leave: Leave) {
    if (!window.confirm(`Are you sure to remove the leave of ${leave.member_name}?`)) {
      return;
    }

    setDeletingId(leave.id);
    const { error } = await supabase
      .from("leaves")
      .delete()
      .eq("id", leave.id);

    if (error) {
      console.error("Error removing leave:", error);
      setMessage("Could not remove leave. Please try again.");
      setDeletingId(null);
      return;
    }

    setMembers((current) => current.filter((member) => member.id !== leave.id));
    setMessage(`Leave for ${leave.member_name} removed.`);
    setDeletingId(null);
  }

  return (
    <main className="min-h-screen max-w-md mx-auto p-4">
      <Link href="/" className="text-blue-600 text-sm">← Back to calendar</Link>

      <h1 className="text-xl font-bold mt-3 mb-4">
        {format(parseISO(date), "EEEE, d MMMM yyyy")}
      </h1>

      <section className="bg-white rounded-xl shadow p-4 mb-4">
        <h2 className="font-semibold mb-2">On leave ({members.length})</h2>
        {loading ? (
          <p className="text-gray-500 text-sm">Loading...</p>
        ) : members.length === 0 ? (
          <p className="text-gray-500 text-sm">Nobody has reserved this date.</p>
        ) : (
          <ul className="space-y-1">
            {members.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-3 bg-red-100 text-red-800 rounded px-3 py-2"
              >
                <span className="break-words">{m.member_name}</span>
                <button
                  type="button"
                  onClick={() => removeLeave(m)}
                  disabled={deletingId !== null}
                  aria-label={`Remove leave for ${m.member_name}`}
                  className="shrink-0 rounded border border-red-300 px-2 py-1 text-sm disabled:opacity-50"
                >
                  {deletingId === m.id ? "Removing..." : "Remove"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-white rounded-xl shadow p-4">
        <h2 className="font-semibold mb-2">Request leave for this date</h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="w-full border rounded px-3 py-3 mb-3"
        />
        <button
          onClick={requestLeave}
          className="w-full bg-blue-600 text-white rounded py-3 font-medium"
        >
          Request leave
        </button>
        {message && <p className="text-sm mt-3 text-gray-700">{message}</p>}
      </section>
    </main>
  );
}

export default function DatePage() {
  return (
    <Suspense fallback={<main className="min-h-screen p-4">Loading date...</main>}>
      <DatePageContent />
    </Suspense>
  );
}