"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  addMonths,
  format,
  parseISO,
  startOfMonth,
  subMonths,
} from "date-fns";
import { supabase } from "@/lib/supabase";

type Activity = {
  id: number;
  member_name: string;
  leave_date: string;
  created_at: string;
};

export default function ActivityPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [leaveDateFilter, setLeaveDateFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const currentMonthStart = startOfMonth(new Date());
      const previousMonthStart = subMonths(currentMonthStart, 1);
      const nextMonthStart = addMonths(currentMonthStart, 1);
      const { data, error: queryError } = await supabase
        .from("leaves")
        .select("id, member_name, leave_date, created_at")
        .gte("created_at", previousMonthStart.toISOString())
        .lt("created_at", nextMonthStart.toISOString())
        .order("created_at", { ascending: true })
        .order("id", { ascending: true });

      if (cancelled) {
        return;
      }

      if (queryError) {
        console.error("Error loading activity:", queryError);
        setError("Could not load activity. Please try again later.");
      } else {
        setActivities(data ?? []);
      }
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const leaveDates = Array.from(
    new Set(activities.map((activity) => activity.leave_date))
  ).sort();
  const filteredActivities = leaveDateFilter
    ? activities.filter(
        (activity) => activity.leave_date === leaveDateFilter
      )
    : activities;

  return (
    <main className="min-h-screen bg-[#f4f7f4] px-3 py-8 text-slate-900 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-3xl">
        <Link
          href="/"
          className="text-sm font-medium text-emerald-800 hover:underline"
        >
          ← Back to calendar
        </Link>

        <header className="mb-6 mt-4">
          <h1 className="text-3xl font-semibold tracking-tight text-[#183127]">
            Activity
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Leave requests made this month and last month, oldest first.
          </p>
        </header>

        <section className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="text-lg font-semibold text-[#183127]">
              Leave requests
            </h2>
            <label
              htmlFor="leave-date-filter"
              className="flex flex-col gap-1 text-sm font-medium text-slate-700"
            >
              Filter by leave date
              <select
                id="leave-date-filter"
                value={leaveDateFilter}
                onChange={(event) => setLeaveDateFilter(event.target.value)}
                className="min-w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All leave dates</option>
                {leaveDates.map((leaveDate) => (
                  <option key={leaveDate} value={leaveDate}>
                    {format(parseISO(leaveDate), "EEE, d MMM yyyy")}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          ) : loading ? (
            <p className="text-sm text-slate-500">Loading activity...</p>
          ) : filteredActivities.length === 0 ? (
            <p className="text-sm text-slate-500">
              {leaveDateFilter
                ? "No requests found for this leave date."
                : "No leave requests were made this month or last month."}
            </p>
          ) : (
            <div
              className={
                filteredActivities.length > 10
                  ? "max-h-[70vh] overflow-y-auto overscroll-contain pr-2"
                  : undefined
              }
            >
              <ul className="divide-y divide-emerald-100">
                {filteredActivities.map((activity) => (
                  <li
                    key={activity.id}
                    className="grid gap-3 py-4 sm:grid-cols-3 sm:gap-4"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Person
                      </p>
                      <p className="mt-1 break-words font-medium text-slate-800">
                        {activity.member_name}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Requested at
                      </p>
                      <p className="mt-1 text-sm text-slate-700">
                        {format(
                          parseISO(activity.created_at),
                          "d MMM yyyy, h:mm a"
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Leave date
                      </p>
                      <p className="mt-1 text-sm text-slate-700">
                        {format(
                          parseISO(activity.leave_date),
                          "EEE, d MMM yyyy"
                        )}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
