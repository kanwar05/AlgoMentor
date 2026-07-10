import { ArrowUpRight, Check, Clock3, Dumbbell, RotateCcw, SkipForward, Sparkles, Target, Timer, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { demoTodayQueue } from "../data/demoData";

const itemMeta = {
  revision: { label: "Revision due", icon: RotateCcw, tone: "bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" },
  weak_topic: { label: "Weak topic", icon: Target, tone: "bg-rose-100 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300" },
  stretch: { label: "Stretch problem", icon: Dumbbell, tone: "bg-violet-100 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300" },
  mock_interview: { label: "Mock interview", icon: Trophy, tone: "bg-lime-200 text-lime-800 dark:bg-lime-400/10 dark:text-lime-300" }
};

function QueueSkeleton() {
  return (
    <section className="mb-6 animate-pulse" aria-label="Loading today's practice plan">
      <div className="mb-4 h-8 w-64 rounded-xl bg-slate-200 dark:bg-white/10" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => <div key={item} className="h-56 rounded-3xl bg-slate-200 dark:bg-white/10" />)}
      </div>
    </section>
  );
}

export default function TodayPracticeQueue() {
  const { demoMode } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(demoMode ? demoTodayQueue : null);
  const [loading, setLoading] = useState(!demoMode);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    if (demoMode) { setData(demoTodayQueue); setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const response = await api.get("/today", { params: { timezoneOffset: new Date().getTimezoneOffset() } });
      setData(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not build today's plan");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [demoMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const mutate = async (item, action) => {
    setBusyId(item._id);
    setError(null);
    try {
      if (demoMode) {
        const queue = structuredClone(data.queue);
        const target = queue.items.find((entry) => entry._id === item._id);
        target.status = action === "complete" ? "completed" : "skipped";
        const completed = queue.items.filter((entry) => entry.status === "completed").length;
        const resolved = queue.items.filter((entry) => entry.status !== "pending").length;
        queue.completion = Math.round((completed / queue.items.length) * 100);
        queue.status = resolved === queue.items.length ? "completed" : "in_progress";
        setData((current) => ({ ...current, queue }));
      } else {
        const response = await api.post(`/today/${action}`, { itemId: item._id, timezoneOffset: new Date().getTimezoneOffset() });
        setData(response.data);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || `Could not ${action} this item`);
    } finally {
      setBusyId(null);
    }
  };

  const queue = data?.queue;
  const nextItem = queue?.items?.find((item) => item.status === "pending");
  const remainingMinutes = useMemo(() => queue?.items?.filter((item) => item.status === "pending").reduce((sum, item) => sum + item.estimatedMinutes, 0) || 0, [queue]);
  const start = () => {
    if (!nextItem) return;
    if (nextItem.link?.startsWith("/")) navigate(nextItem.link);
    else if (nextItem.link) window.open(nextItem.link, "_blank", "noopener,noreferrer");
  };

  if (loading) return <QueueSkeleton />;
  if (!queue) return (
    <section className="card mb-6 border-dashed text-center" role="alert">
      <Sparkles className="mx-auto text-violet-500" />
      <h2 className="mt-3 font-display text-xl font-bold">Today’s plan is taking a break</h2>
      <p className="mt-1 text-sm text-slate-500">{error || "Log a problem to unlock a personalized daily queue."}</p>
      <button className="btn-secondary mt-4" onClick={load}>Try again</button>
    </section>
  );

  return (
    <section className="mb-6" aria-labelledby="today-heading">
      <div className="mb-4 flex flex-col gap-4 rounded-3xl bg-ink p-5 text-white dark:bg-[#181a1f] md:flex-row md:items-center md:justify-between">
        <div>
          <p className="eyebrow text-lime-400">Your daily practice queue</p>
          <h2 id="today-heading" className="mt-1 font-display text-2xl font-extrabold">Today’s study plan</h2>
          <p className="mt-1 text-sm text-white/55">A focused sequence built from your revision schedule and recommendation signals.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-white/70"><Timer size={17} /> {remainingMinutes} min remaining</span>
          <button className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-bold text-ink disabled:cursor-not-allowed disabled:opacity-50" onClick={start} disabled={!nextItem}>
            {nextItem ? "Start practice" : "Plan complete"} <ArrowUpRight size={17} />
          </button>
        </div>
        <div className="absolute" aria-live="polite">{error}</div>
      </div>

      <div className="mb-4 card p-4">
        <div className="mb-2 flex items-center justify-between text-sm"><span className="font-bold">Daily progress</span><span className="font-display font-extrabold text-violet-600 dark:text-violet-300">{queue.completion}%</span></div>
        <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="progressbar" aria-label="Daily practice completion" aria-valuenow={queue.completion} aria-valuemin="0" aria-valuemax="100">
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-lime-400 transition-all" style={{ width: `${queue.completion}%` }} />
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          ["Overall completion", `${data?.analytics?.completionPercent || 0}%`],
          ["Average task", `${data?.analytics?.averageTimeMinutes || 0} min`],
          ["Skipped ratio", `${data?.analytics?.skippedRatio || 0}%`],
          ["Longest streak", `${data?.analytics?.longestStreak || 0} days`]
        ].map(([label, value]) => <div key={label} className="rounded-2xl border bg-white px-4 py-3 dark:bg-white/[.04]"><p className="text-xs font-semibold text-slate-400">{label}</p><p className="mt-1 font-display text-lg font-extrabold">{value}</p></div>)}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {queue.items.map((item) => {
          const meta = itemMeta[item.type] || itemMeta.weak_topic;
          const Icon = meta.icon;
          const resolved = item.status !== "pending";
          return (
            <article key={item._id} className={`card flex min-h-60 flex-col transition ${resolved ? "opacity-65" : "hover:-translate-y-1 hover:shadow-md"}`}>
              <div className="flex items-start justify-between gap-3">
                <span className={`grid h-10 w-10 place-items-center rounded-2xl ${meta.tone}`}><Icon size={19} /></span>
                <span className="flex items-center gap-1 text-xs font-semibold text-slate-400"><Clock3 size={14} /> {item.estimatedMinutes} min</span>
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-400">{meta.label}</p>
              <h3 className="mt-1 font-display text-lg font-extrabold leading-snug">{item.title}</h3>
              <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-500">{item.reason || item.description}</p>
              <div className="mt-auto flex items-center gap-2 pt-5">
                {resolved ? (
                  <span className={`flex items-center gap-2 text-sm font-bold ${item.status === "completed" ? "text-emerald-600" : "text-slate-400"}`}><Check size={17} /> {item.status === "completed" ? "Completed" : "Skipped"}</span>
                ) : (
                  <>
                    <button className="btn-primary flex-1 px-3" disabled={busyId === item._id} onClick={() => mutate(item, "complete")}><Check size={16} /> Complete</button>
                    <button className="rounded-xl border p-2.5 text-slate-400 hover:bg-slate-50 hover:text-ink dark:hover:bg-white/5 dark:hover:text-white" aria-label={`Skip ${item.title}`} disabled={busyId === item._id} onClick={() => mutate(item, "skip")}><SkipForward size={17} /></button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
