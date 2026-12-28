"use client";

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DashboardShell } from "@/components/DashboardShell";
import { apiFetch } from "@/lib/api";

interface SubjectRow {
  subject_code: string;
  subject_name: string;
  grade: string;
  result_status: string;
}

interface StudentResultRow {
  id: string;
  semester: number;
  result_status: string;
  exam_session: string;
  retrieved_at: string;
  subjects: SubjectRow[];
}

export default function ResultsPage() {
  const [results, setResults] = useState<StudentResultRow[]>([]);
  const [regNo, setRegNo] = useState("");
  const [selectedSession, setSelectedSession] = useState<string>("ALL");
  const [selectedSemester, setSelectedSemester] = useState<string>("ALL");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ registrationNumber: string; results: StudentResultRow[] }>("/api/results")
      .then((res) => {
        setRegNo(res.registrationNumber);
        setResults(res.results);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load results"));
  }, []);

  const sessions = useMemo(
    () => Array.from(new Set(results.map((r) => r.exam_session))),
    [results]
  );
  const semesters = useMemo(
    () => Array.from(new Set(results.map((r) => String(r.semester)))),
    [results]
  );

  const filtered = useMemo(
    () =>
      results.filter(
        (r) =>
          (selectedSession === "ALL" || r.exam_session === selectedSession) &&
          (selectedSemester === "ALL" || String(r.semester) === selectedSemester)
      ),
    [results, selectedSession, selectedSemester]
  );

  const gradeChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of filtered) {
      for (const s of r.subjects) {
        counts.set(s.grade, (counts.get(s.grade) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([grade, count]) => ({ grade, count }));
  }, [filtered]);

  function handleDownloadSummary() {
    const blob = new Blob([JSON.stringify({ registrationNumber: regNo, results: filtered }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `resultpulse-${regNo || "summary"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <DashboardShell
      title="My Results"
      subtitle={regNo ? `Verified records for Register Number ${regNo}` : "Verified examination results"}
    >
      {error && (
        <div className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedSession}
            onChange={(e) => setSelectedSession(e.target.value)}
            className="rounded-lg border border-white/15 bg-surface px-3 py-2 text-sm text-ivory focus:border-gold focus:outline-none"
          >
            <option value="ALL">All Exam Sessions</option>
            {sessions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value)}
            className="rounded-lg border border-white/15 bg-surface px-3 py-2 text-sm text-ivory focus:border-gold focus:outline-none"
          >
            <option value="ALL">All Semesters</option>
            {semesters.map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={handleDownloadSummary}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-gold/40 bg-surface px-4 py-2 text-xs font-semibold text-gold hover:bg-surface-elevated disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          Download Result Summary
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-surface p-10 text-center">
          <p className="text-sm text-ivory/70">
            No verified examination results are stored yet. Once Anna University publishes results
            and your authorized retrieval completes, they will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {gradeChartData.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-surface p-6">
              <h2 className="mb-4 text-sm font-semibold text-ivory">Grade Distribution</h2>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gradeChartData}>
                    <XAxis dataKey="grade" stroke="#9499A6" fontSize={12} />
                    <YAxis allowDecimals={false} stroke="#9499A6" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0F1117",
                        borderColor: "rgba(255,255,255,0.1)",
                        color: "#F5F2EB",
                      }}
                    />
                    <Bar dataKey="count" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {filtered.map((res) => (
            <div key={res.id} className="overflow-hidden rounded-xl border border-white/10 bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-surface-elevated px-6 py-4">
                <div>
                  <h3 className="text-base font-semibold text-ivory">
                    {res.exam_session} — Semester {res.semester}
                  </h3>
                  <p className="mt-0.5 font-mono text-xs text-ivory/55">
                    Retrieved: {new Date(res.retrieved_at).toLocaleString()}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${
                    res.result_status === "PASS"
                      ? "bg-emerald/15 text-emerald"
                      : "bg-gold/15 text-gold"
                  }`}
                >
                  {res.result_status}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 text-xs uppercase text-ivory/55">
                    <tr>
                      <th className="px-6 py-3">Subject Code</th>
                      <th className="px-6 py-3">Subject Name</th>
                      <th className="px-6 py-3">Grade</th>
                      <th className="px-6 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {res.subjects.map((sub) => (
                      <tr key={sub.subject_code} className="hover:bg-white/[0.02]">
                        <td className="px-6 py-3.5 font-mono text-xs text-gold">
                          {sub.subject_code}
                        </td>
                        <td className="px-6 py-3.5 text-ivory">{sub.subject_name}</td>
                        <td className="px-6 py-3.5 font-mono font-semibold text-ivory">
                          {sub.grade}
                        </td>
                        <td className="px-6 py-3.5 font-mono text-xs text-emerald">
                          {sub.result_status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
