"use client";

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DayButton, DayPicker, type DayButtonProps } from "react-day-picker";
import { format, parseISO } from "date-fns";
import "react-day-picker/style.css";
import { supabase } from "@/lib/supabase";

const ReservationCountsContext = createContext<Record<string, number>>({});

function ReservationCountDayButton(props: DayButtonProps) {
  const reservationCounts = useContext(ReservationCountsContext);
  const count = reservationCounts[format(props.day.date, "yyyy-MM-dd")];

  return (
    <DayButton {...props}>
      {props.children}
      {count !== undefined && (
        <span className="leave-calendar-count" aria-hidden="true">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </DayButton>
  );
}

export default function Home() {
  const router = useRouter();
  const [reserved, setReserved] = useState<Date[]>([]);
  const [reservationCounts, setReservationCounts] = useState<
    Record<string, number>
  >({});
  const [selected, setSelected] = useState<Date[]>([]);
  const [endMonth, setEndMonth] = useState<Date | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const today = new Date();
    startTransition(() => {
      setEndMonth(
        new Date(
          today.getFullYear(),
          today.getMonth() + (today.getDate() > 20 ? 1 : 0),
          1
        )
      );
    });

    async function load() {
      const { data, error } = await supabase.from("leaves").select("leave_date");
      if (error) {
        setError("Could not load leave data. Please try again later.");
        return;
      }
      const counts: Record<string, number> = {};
      for (const { leave_date } of data ?? []) {
        counts[leave_date] = (counts[leave_date] ?? 0) + 1;
      }
      setReservationCounts(counts);
      setReserved(Object.keys(counts).map((leaveDate) => parseISO(leaveDate)));
    }
    load();
  }, []);

  return (
    <main className="min-h-screen bg-[#f4f7f4] px-3 py-8 text-slate-900 sm:px-6 sm:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center">
        <header className="mb-8 text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-white/80 px-3 py-1.5 text-xs font-semibold tracking-[0.16em] text-emerald-800 shadow-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            TEAM PLANNER
          </p>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#183127] sm:text-4xl">
            Team leave calendar - PBU
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600 sm:text-base">
            Plan time away together. Choose dates to check availability and
            request leave.
          </p>
        </header>

        <section
          aria-labelledby="calendar-title"
          className="w-full max-w-xl overflow-hidden rounded-3xl border border-emerald-100/80 bg-white shadow-[0_24px_70px_-38px_rgba(24,49,39,0.35)]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-emerald-100 bg-gradient-to-r from-[#eff7f1] to-[#fbf8f2] px-5 py-5 sm:px-7">
            <div>
              <p className="text-xs font-semibold tracking-[0.15em] text-emerald-800/70">
                SHARED SCHEDULE
              </p>
              <h2
                id="calendar-title"
                className="mt-1 text-xl font-semibold text-[#183127]"
              >
                Choose a day
              </h2>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-baseline gap-1 whitespace-nowrap rounded-2xl border border-white/80 bg-white/75 px-3 py-2 text-center shadow-sm">
                <span className="text-xs text-slate-500 text-[#183127]">
                  {reserved.length}
                </span>
                <span className="text-xs text-slate-500">
                  {reserved.length === 1 ? "date" : "dates"} reserved
                </span>
              </div>
              <Link
                href="/activity"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-100 bg-white/75 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition hover:bg-white"
              >
                See Activity <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          <div className="px-4 pb-5 pt-4 sm:px-7 sm:pb-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                <span className="h-3 w-3 rounded-full border border-[#f2c8bf] bg-[#fff0ec]" />
                Reserved
              </span>
              <div className="ml-auto flex flex-col items-end text-right text-xs text-slate-500">
                <span>Select one or more dates to request leave</span>
                <span>Count on top of the date shows no. of leave requests</span>

              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="mb-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <div className="leave-calendar mx-auto w-fit max-w-full overflow-x-auto rounded-2xl bg-[#fafcf9] p-2 sm:p-3">
              {endMonth ? (
                <ReservationCountsContext.Provider value={reservationCounts}>
                  <DayPicker
                    mode="multiple"
                    className="mx-auto"
                    endMonth={endMonth}
                    selected={selected}
                    onSelect={(days) => setSelected(days ?? [])}
                    modifiers={{ reserved }}
                    modifiersClassNames={{ reserved: "leave-calendar-reserved" }}
                    components={{ DayButton: ReservationCountDayButton }}
                  />
                </ReservationCountsContext.Provider>
              ) : (
                <p className="px-5 py-12 text-center text-sm text-slate-500">
                  Loading calendar...
                </p>
              )}
            </div>
            {selected.length > 0 && (
              <div className="mt-5 rounded-2xl border border-emerald-100 bg-[#f7fbf7] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#183127]">
                    {selected.length}{" "}
                    {selected.length === 1 ? "date" : "dates"} selected
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelected([])}
                    className="text-sm font-medium text-slate-600 underline underline-offset-2"
                  >
                    Clear
                  </button>
                </div>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {[...selected]
                    .sort((a, b) => a.getTime() - b.getTime())
                    .map((day) => (
                      <li
                        key={format(day, "yyyy-MM-dd")}
                        className="rounded-full bg-white px-3 py-1 text-sm text-emerald-900 shadow-sm"
                      >
                        {format(day, "d MMM yyyy")}
                      </li>
                    ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    const dates = [...selected]
                      .sort((a, b) => a.getTime() - b.getTime())
                      .map((day) => format(day, "yyyy-MM-dd"));
                    router.push(
                      `/date/${dates[0]}?dates=${dates.join(",")}`
                    );
                  }}
                  className="mt-4 w-full rounded-xl bg-[#176b57] px-4 py-3 font-semibold text-white transition hover:bg-[#145743]"
                >
                  Continue to request
                </button>
              </div>
            )}
          </div>

        </section>

        <p className="mt-6 text-center text-xs text-slate-500">
          Shared with your team · Updated as leave is requested
        </p>
      </div>
    </main>
  );
}