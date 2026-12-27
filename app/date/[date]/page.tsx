"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { supabase } from "@/lib/supabase";

type Leave = {
  id: number;
  member_name: string;
  leave_date: string;
  created_at: string;
};

function parseLeaveNames(value: string | undefined) {
  if (!value) {
    return {
      names: [],
      error: "Name options are not configured. Set NEXT_PUBLIC_LEAVE_MEMBERS.",
    };
  }

  try {
    const parsed: unknown = JSON.parse(value);
    if (
      !Array.isArray(parsed) ||
      parsed.length === 0 ||
      !parsed.every(
        (name): name is string =>
          typeof name === "string" && name.trim().length > 0
      )
    ) {
      throw new Error("Invalid name list");
    }

    return {
      names: parsed
        .map((name) => name.trim())
        .sort((first, second) => first.localeCompare(second, "en")),
      error: "",
    };
  } catch {
    return {
      names: [],
      error:
        "Name options are invalid. Set NEXT_PUBLIC_LEAVE_MEMBERS to a JSON array of names.",
    };
  }
}

const leaveNameOptions = parseLeaveNames(
  process.env.NEXT_PUBLIC_LEAVE_MEMBERS
);

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = parseISO(value);
  return !Number.isNaN(parsed.getTime()) && format(parsed, "yyyy-MM-dd") === value;
}

function fetchLeaves(dates: string[]) {
  return supabase
    .from("leaves")
    .select("id, member_name, leave_date, created_at")
    .in("leave_date", dates)
    .order("leave_date", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
}

function maximumLeavesFor(date: string) {
  const dayOfWeek = parseISO(date).getDay();
  const reduction = dayOfWeek === 1 || dayOfWeek === 3 ? 3 : 2;
  return Math.max(0, leaveNameOptions.names.length - reduction);
}

function DatePageContent() {
  const { date } = useParams<{ date: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedDates = searchParams.get("dates");
  const dateKey = requestedDates ?? date;
  const rawDates = dateKey ? dateKey.split(",") : [];
  const hasInvalidDate = rawDates.some((value) => !isValidDate(value));
  const dates = Array.from(new Set(rawDates.filter(isValidDate)));
  const [members, setMembers] = useState<Leave[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  function removeSelectedDate(dateToRemove: string) {
    const remainingDates = dates.filter(
      (selectedDate) => selectedDate !== dateToRemove
    );

    if (remainingDates.length === 0) {
      router.replace("/");
      return;
    }

    router.replace(
      `/date/${remainingDates[0]}?dates=${remainingDates.join(",")}`
    );
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const selectedDates = dateKey.split(",");
      if (selectedDates.some((value) => !isValidDate(value))) {
        return;
      }

      const { data, error } = await fetchLeaves(
        Array.from(new Set(selectedDates))
      );
      if (cancelled) {
        return;
      }

      if (error) {
        console.error("Error loading leave:", error);
        setLoadError("Could not load leave data. Please try again later.");
      } else {
        setMembers(data ?? []);
        setLoadError("");
      }
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [dateKey]);

  async function requestLeave() {
    if (loading) {
      setMessage("Please wait while leave data loads.");
      return;
    }
    if (!leaveNameOptions.names.includes(name)) {
      setMessage("Please select your name.");
      return;
    }
    if (hasInvalidDate || dates.length === 0) {
      setMessage(
        hasInvalidDate
          ? "The selected dates are invalid. Please choose them again."
          : "Select at least one date before requesting leave."
      );
      return;
    }

    setRequesting(true);
    const { data: latestMembers, error: capacityError } = await fetchLeaves(
      dates
    );
    if (capacityError) {
      console.error("Error checking leave capacity:", capacityError);
      setLoadError("Could not verify leave capacity. Please try again.");
      setRequesting(false);
      return;
    }

    const currentMembers = latestMembers ?? [];
    setMembers(currentMembers);
    const fullDates = dates.filter((selectedDate) => {
      const leaveCount = currentMembers.filter(
        (member) => member.leave_date === selectedDate
      ).length;
      return leaveCount >= maximumLeavesFor(selectedDate);
    });
    if (fullDates.length > 0) {
      setMessage(
        `Maximum leave capacity reached for ${fullDates
          .map((fullDate) => format(parseISO(fullDate), "EEE, d MMM yyyy"))
          .join(", ")}. No leave was requested.`
      );
      setRequesting(false);
      return;
    }

    const { error } = await supabase.from("leaves").insert(
      dates.map((leaveDate) => ({
        member_name: name,
        leave_date: leaveDate,
      }))
    );

    if (error) {
      console.error("Error inserting leave:", error);
      setMessage(
        error.code === "23505"
          ? "You already reserved one or more selected dates."
          : "Something went wrong. Try again."
      );
      setRequesting(false);
      return;
    }
    setName("");
    setMessage(
      `Leave requested for ${dates.length} ${
        dates.length === 1 ? "date" : "dates"
      }`
    );
    const { data, error: refreshError } = await fetchLeaves(dates);
    if (refreshError) {
      console.error("Error refreshing leave:", refreshError);
      setLoadError("Could not refresh leave data. Please try again later.");
    } else {
      setMembers(data ?? []);
      setLoadError("");
    }
    setRequesting(false);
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
        Request leave
      </h1>

      {hasInvalidDate ? (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          The selected dates are invalid. Please choose them again from the calendar.
        </p>
      ) : (
        <>
          <section className="bg-white rounded-xl shadow p-4 mb-4">
            <h2 className="font-semibold mb-2">
              No.of Selected dates: {dates.length}
            </h2>
            {/* {dates.length === 0 ? (
              <p className="text-sm text-gray-500">No dates selected.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {dates.map((selectedDate) => (
                  <li
                    key={selectedDate}
                    className="flex items-center gap-2 rounded-full bg-emerald-50 py-1 pl-3 pr-1 text-sm text-emerald-900"
                  >
                    {format(parseISO(selectedDate), "EEE, d MMM yyyy")}
                    <button
                      type="button"
                      onClick={() => removeSelectedDate(selectedDate)}
                      aria-label={`Remove ${format(
                        parseISO(selectedDate),
                        "EEE, d MMM yyyy"
                      )} from selected dates`}
                      className="rounded-full px-2 py-0.5 text-emerald-800 hover:bg-emerald-100"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )} */}
          </section>

          {loadError && (
            <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {loadError}
            </p>
          )}

          <section className="bg-white rounded-xl shadow p-4 mb-4">
            <h2 className="font-semibold mb-2">Already on leave</h2>
            {dates.length === 0 ? (
              <p className="text-gray-500 text-sm">No dates selected.</p>
            ) : loading ? (
              <p className="text-gray-500 text-sm">Loading...</p>
            ) : (
              <ul className="space-y-4">
                {dates.map((selectedDate) => {
                  const dateMembers = members.filter(
                    (member) => member.leave_date === selectedDate
                  );

                  return (
                    <li key={selectedDate}>
                      <h3 className="mb-2 text-sm font-medium text-gray-700">
                        {format(parseISO(selectedDate), "EEE, d MMM yyyy")}
                      </h3>
                      <p className="mb-2 text-xs text-gray-500">
                        {leaveNameOptions.error
                          ? "Leave capacity unavailable."
                          : `${dateMembers.length} of ${maximumLeavesFor(
                              selectedDate
                            )} leaves reserved.`}
                      </p>
                      {dateMembers.length === 0 ? (
                        <p className="text-gray-500 text-sm">Nobody has reserved this date.</p>
                      ) : (
                        <ul className="space-y-1">
                          {dateMembers.map((member) => (
                            <li
                              key={member.id}
                              className="flex items-center justify-between gap-3 bg-red-100 text-red-800 rounded px-3 py-2"
                            >
                              <div className="min-w-0">
                                <span className="block break-words font-medium">
                                  {member.member_name}
                                </span>
                                <span className="block text-xs text-red-700/80">
                                  Requested:{" "}
                                  {format(
                                    parseISO(member.created_at),
                                    "d MMM yyyy, h:mm a"
                                  )}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeLeave(member)}
                                disabled={deletingId !== null}
                                aria-label={`Remove leave for ${member.member_name}`}
                                className="shrink-0 rounded border border-red-300 px-2 py-1 text-sm disabled:opacity-50"
                              >
                                {deletingId === member.id ? "Removing..." : "Remove"}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="bg-white rounded-xl shadow p-4">
            <label htmlFor="member-name" className="font-semibold mb-2 block">
              Your name
            </label>
            {leaveNameOptions.error && (
              <p
                role="alert"
                className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {leaveNameOptions.error}
              </p>
            )}
            <select
              id="member-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={leaveNameOptions.names.length === 0}
              className="w-full border rounded px-3 py-3 mb-3 disabled:opacity-50"
            >
              <option value="">Select your name</option>
              {leaveNameOptions.names.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={requestLeave}
              disabled={
                requesting ||
                loading ||
                loadError !== "" ||
                dates.length === 0 ||
                leaveNameOptions.names.length === 0
              }
              className="w-full bg-blue-600 text-white rounded py-3 font-medium disabled:opacity-50"
            >
              {requesting
                ? "Requesting..."
                : dates.length === 0
                  ? "Request leave"
                  : `Request leave for ${dates.length} ${
                      dates.length === 1 ? "date" : "dates"
                    }`}
            </button>
            {message && <p role="status" className="text-sm mt-3 text-gray-700">{message}</p>}
          </section>
        </>
      )}
    </main>
  );
}

export default function DatePage() {
  return (
    <Suspense fallback={<main className="min-h-screen p-4">Loading dates...</main>}>
      <DatePageContent />
    </Suspense>
  );
}
