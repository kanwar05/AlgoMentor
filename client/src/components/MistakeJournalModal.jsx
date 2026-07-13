import { BookOpenCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import api from "../api/client";

export const mistakeTypes = ["Wrong assumption", "Pattern recognition", "Edge case", "Implementation bug", "Complexity", "Data structure choice", "Misread problem", "Time management", "Other"];
const initial = (entry) => ({
  mistakeType: "Pattern recognition", wrongAssumption: "", patternMissed: "", timeWasted: 0,
  confidenceBefore: 40, confidenceAfter: 80, recognitionCue: "", lessonLearned: "",
  nextRevisionDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), ...entry
});

export default function MistakeJournalModal({ problem, entry, onClose, onSaved }) {
  const [form, setForm] = useState(initial(entry));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setForm(initial(entry)); }, [entry]);
  const update = ({ target }) => setForm((value) => ({ ...value, [target.name]: target.value }));
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const payload = { ...form, problem: problem?._id || entry?.problem, problemSource: problem?.source || entry?.problemSource || "manual" };
      const response = entry?._id ? await api.put(`/mistake-journal/${entry._id}`, payload) : await api.post("/mistake-journal", payload);
      onSaved?.(response.data.entry); onClose();
    } catch (err) { setError(err.response?.data?.message || "Could not save journal entry."); }
    finally { setSaving(false); }
  };
  const textField = (name, label, placeholder) => <div><label className="label" htmlFor={`journal-${name}`}>{label}</label><textarea id={`journal-${name}`} name={name} value={form[name] || ""} onChange={update} className="input min-h-20 resize-y" placeholder={placeholder} /></div>;
  return <div className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="journal-title">
    <form onSubmit={submit} className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-2xl dark:bg-[#191b20]">
      <div className="sticky top-0 z-10 flex items-start justify-between border-b bg-white/95 p-6 backdrop-blur dark:bg-[#191b20]/95">
        <div className="flex gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-100 text-violet-600"><BookOpenCheck /></span><div><p className="text-xs font-bold uppercase tracking-widest text-violet-500">Turn friction into recall</p><h2 id="journal-title" className="font-display text-2xl font-bold">Why did this problem feel hard?</h2><p className="text-sm text-slate-500">{problem?.title || entry?.problemTitle}</p></div></div>
        <button type="button" aria-label="Close" onClick={onClose} className="rounded-xl p-2 hover:bg-slate-100 dark:hover:bg-white/5"><X /></button>
      </div>
      <div className="grid gap-5 p-6 md:grid-cols-2">
        {error && <p className="md:col-span-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-600">{error}</p>}
        <div><label className="label" htmlFor="journal-mistakeType">Mistake type</label><select id="journal-mistakeType" className="input" name="mistakeType" value={form.mistakeType} onChange={update}>{mistakeTypes.map((type) => <option key={type}>{type}</option>)}</select></div>
        <div><label className="label" htmlFor="journal-timeWasted">Time wasted (minutes)</label><input id="journal-timeWasted" className="input" type="number" min="0" max="1440" name="timeWasted" value={form.timeWasted} onChange={update} /></div>
        {textField("wrongAssumption", "Wrong assumption", "What did you believe that turned out to be false?")}
        {textField("patternMissed", "Pattern missed", "Which reusable technique did you overlook?")}
        {textField("recognitionCue", "Recognition cue", "What clue should trigger the right pattern next time?")}
        {textField("lessonLearned", "Lesson learned", "Write the explanation your future self needs.")}
        <div><label className="label" htmlFor="journal-confidenceBefore">Confidence before: {form.confidenceBefore}%</label><input id="journal-confidenceBefore" className="w-full accent-violet-600" type="range" min="0" max="100" name="confidenceBefore" value={form.confidenceBefore} onChange={update} /></div>
        <div><label className="label" htmlFor="journal-confidenceAfter">Confidence after: {form.confidenceAfter}%</label><input id="journal-confidenceAfter" className="w-full accent-lime-500" type="range" min="0" max="100" name="confidenceAfter" value={form.confidenceAfter} onChange={update} /></div>
        <div className="md:col-span-2"><label className="label" htmlFor="journal-nextRevisionDate">Next revision date</label><input id="journal-nextRevisionDate" className="input" type="date" name="nextRevisionDate" value={String(form.nextRevisionDate).slice(0, 10)} onChange={update} required /></div>
      </div>
      <div className="sticky bottom-0 flex justify-end gap-3 border-t bg-white/95 p-5 backdrop-blur dark:bg-[#191b20]/95"><button type="button" className="btn-secondary" onClick={onClose}>Skip for now</button><button disabled={saving || !form.lessonLearned} className="btn-primary">{saving ? "Saving…" : entry ? "Save changes" : "Add to journal"}</button></div>
    </form>
  </div>;
}
