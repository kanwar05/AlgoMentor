import Editor from "@monaco-editor/react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Code2,
  Database,
  History,
  LoaderCircle,
  Play,
  Save,
  Send,
  Terminal
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import api from "../api/client";
import ErrorState from "../components/ErrorState";

export const languages = {
  javascript: {
    label: "JavaScript",
    monaco: "javascript",
    template: "const input = require('fs').readFileSync(0, 'utf8').trim();\nconsole.log(input);"
  },
  python: { label: "Python", monaco: "python", template: "import sys\ndata = sys.stdin.read().strip()\nprint(data)" },
  cpp: {
    label: "C++ 20",
    monaco: "cpp",
    template:
      "#include <iostream>\n#include <string>\nusing namespace std;\nint main() {\n  string line; getline(cin, line);\n  cout << line << '\\n';\n  return 0;\n}"
  },
  java: {
    label: "Java 21",
    monaco: "java",
    template:
      'import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner in = new Scanner(System.in);\n    System.out.println(in.hasNextLine() ? in.nextLine() : "");\n  }\n}'
  }
};
const statusStyle = {
  accepted: "text-lime-600",
  completed: "text-lime-600",
  running: "text-amber-500",
  queued: "text-amber-500",
  compilation_error: "text-rose-500",
  runtime_error: "text-rose-500",
  time_limit_exceeded: "text-rose-500",
  system_error: "text-rose-500"
};

export default function CodeWorkspacePage() {
  const { id } = useParams();
  const location = useLocation();
  const passed = location.state?.problem;
  const [problem, setProblem] = useState(passed || null);
  const [loadError, setLoadError] = useState("");
  const [language, setLanguage] = useState("javascript");
  const draftKey = useMemo(() => `algomentor_draft_${id}_${language}`, [id, language]);
  const [code, setCode] = useState(
    () => localStorage.getItem(`algomentor_draft_${id}_javascript`) || languages.javascript.template
  );
  const [customInput, setCustomInput] = useState("");
  const [expectedOutput, setExpectedOutput] = useState("");
  const [complexityNotes, setComplexityNotes] = useState("");
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState([]);
  const [saved, setSaved] = useState(true);
  const [dark, setDark] = useState(document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const observer = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (passed || !id) return;
    api
      .get(`/problems/${id}`)
      .then(({ data }) => setProblem(data.problem || data))
      .catch((err) => setLoadError(err.response?.data?.message || "Could not load problem"));
  }, [id, passed]);
  const loadHistory = useCallback(
    () =>
      api
        .get("/code/submissions", { params: { problem: id } })
        .then(({ data }) => setHistory(data.submissions || []))
        .catch(() => {}),
    [id]
  );
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);
  useEffect(() => {
    setCode(localStorage.getItem(draftKey) || languages[language].template);
  }, [draftKey, language]);
  useEffect(() => {
    setSaved(false);
    const timer = setTimeout(() => {
      localStorage.setItem(draftKey, code);
      setSaved(true);
    }, 600);
    return () => clearTimeout(timer);
  }, [code, draftKey]);
  const execute = async (mode) => {
    setRunning(true);
    setResult({ status: "queued", output: "", error: "" });
    try {
      const { data } = await api.post("/code/execute", {
        problem: id,
        problemSource: problem?.source || "manual",
        language,
        code,
        customInput,
        expectedOutput,
        complexityNotes,
        mode
      });
      setResult(data.submission);
      loadHistory();
    } catch (err) {
      setResult({ status: "system_error", error: err.response?.data?.message || "Execution failed" });
    } finally {
      setRunning(false);
    }
  };
  const restore = (attempt) => {
    setLanguage(attempt.language);
    setTimeout(() => setCode(attempt.code), 0);
    setCustomInput(attempt.customInput || "");
    setExpectedOutput(attempt.expectedOutput || "");
    setComplexityNotes(attempt.complexityNotes || "");
    setResult(attempt);
  };
  if (loadError) return <ErrorState title="Could not open workspace" message={loadError} />;
  return (
    <div className="-m-4 md:-m-8">
      <header className="flex flex-wrap items-center gap-3 border-b bg-white px-4 py-3 dark:bg-[#15171b] md:px-6">
        <Link to="/app/problems" className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/5">
          <ArrowLeft size={19} />
        </Link>
        <Code2 className="text-violet-500" />
        <div className="min-w-0">
          <h1 className="truncate font-bold">{problem?.title || "Coding workspace"}</h1>
          <p className="text-xs text-slate-400">
            {problem?.difficulty} · {problem?.topics?.join(" · ")}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="hidden items-center gap-1 text-xs text-slate-400 sm:flex">
            <Save size={13} /> {saved ? "Draft saved" : "Saving…"}
          </span>
          <select
            aria-label="Language"
            className="input w-40 py-2"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {Object.entries(languages).map(([key, item]) => (
              <option value={key} key={key}>
                {item.label}
              </option>
            ))}
          </select>
          <button disabled={running} onClick={() => execute("run")} className="btn-secondary">
            <Play size={15} /> Run
          </button>
          <button disabled={running} onClick={() => execute("submit")} className="btn-primary">
            <Send size={15} /> Submit
          </button>
        </div>
      </header>
      <div className="grid min-h-[calc(100vh-8rem)] xl:grid-cols-[minmax(0,1fr)_420px]">
        <main className="min-w-0 border-r">
          <Editor
            height="calc(100vh - 8rem)"
            language={languages[language].monaco}
            value={code}
            onChange={(value) => setCode(value || "")}
            theme={dark ? "vs-dark" : "light"}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              lineHeight: 22,
              automaticLayout: true,
              padding: { top: 16 },
              scrollBeyondLastLine: false,
              tabSize: 2
            }}
          />
        </main>
        <aside className="max-h-[calc(100vh-8rem)] overflow-y-auto bg-slate-50 p-4 dark:bg-[#111317]">
          <div className="space-y-4">
            <section className="card rounded-2xl">
              <label className="label" htmlFor="custom-input">
                Custom input
              </label>
              <textarea
                id="custom-input"
                className="input min-h-24 font-mono"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="stdin passed to your program"
              />
              <label className="label mt-4" htmlFor="expected-output">
                Expected output <span className="normal-case tracking-normal text-slate-400">(used on Submit)</span>
              </label>
              <textarea
                id="expected-output"
                className="input min-h-20 font-mono"
                value={expectedOutput}
                onChange={(e) => setExpectedOutput(e.target.value)}
                placeholder="Optional exact output"
              />
            </section>
            <section className="card rounded-2xl">
              <label className="label" htmlFor="complexity-notes">
                Complexity notes
              </label>
              <textarea
                id="complexity-notes"
                className="input min-h-20"
                value={complexityNotes}
                onChange={(e) => setComplexityNotes(e.target.value)}
                placeholder="Time: O(n), Space: O(n). Explain the tradeoff…"
              />
            </section>
            <section className="card rounded-2xl">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold">
                  <Terminal size={17} /> Output console
                </h2>
                {result && (
                  <span className={`text-xs font-bold uppercase ${statusStyle[result.status] || "text-slate-500"}`}>
                    {result.status?.replaceAll("_", " ")}
                  </span>
                )}
              </div>
              {running ? (
                <div className="flex items-center gap-2 py-8 text-sm text-amber-500">
                  <LoaderCircle className="animate-spin" /> Running in isolated container…
                </div>
              ) : result ? (
                <>
                  <pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-ink p-3 font-mono text-xs text-slate-100">
                    {result.error || result.output || "Program finished without output."}
                  </pre>
                  <div className="mt-3 flex gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock3 size={13} /> {result.executionTimeMs || 0} ms
                    </span>
                    <span className="flex items-center gap-1">
                      <Database size={13} /> {result.memoryKb ? `${result.memoryKb} KB` : "≤ 128 MB limit"}
                    </span>
                  </div>
                </>
              ) : (
                <p className="py-8 text-center text-sm text-slate-400">
                  Run code to see output and compilation errors.
                </p>
              )}
            </section>
            <section className="card rounded-2xl">
              <h2 className="flex items-center gap-2 font-bold">
                <History size={17} /> Previous attempts
              </h2>
              <div className="mt-3 space-y-2">
                {history.length ? (
                  history.map((attempt) => (
                    <button
                      onClick={() => restore(attempt)}
                      key={attempt._id}
                      className="flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:border-violet-300"
                    >
                      <span className={statusStyle[attempt.status]}>
                        {["accepted", "completed"].includes(attempt.status) ? (
                          <CheckCircle2 size={17} />
                        ) : (
                          <AlertCircle size={17} />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">
                          {languages[attempt.language]?.label} · {attempt.mode}
                        </span>
                        <span className="block text-xs text-slate-400">
                          {new Date(attempt.createdAt).toLocaleString()}
                        </span>
                      </span>
                      <span className="text-xs text-slate-400">{attempt.executionTimeMs} ms</span>
                    </button>
                  ))
                ) : (
                  <p className="py-5 text-center text-sm text-slate-400">No attempts yet.</p>
                )}
              </div>
            </section>
          </div>
        </aside>
      </div>
    </div>
  );
}
