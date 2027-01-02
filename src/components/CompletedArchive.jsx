import React, { useMemo, useState } from 'react';
import { Archive, CheckCircle2, Download, Search, Clock, MapPin, User } from 'lucide-react';
import { DEPARTMENT_META } from '../lib/api';

export default function CompletedArchive({ events = [], onSelectEvent }) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');

  const completedEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events
      .filter((ev) => ev.status === 'Completed')
      .filter((ev) => {
        if (deptFilter !== 'All' && ev.department !== deptFilter) return false;
        if (q) {
          const hay = `${ev.title} ${ev.assignee} ${ev.location} ${ev.department}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
  }, [events, deptFilter, search]);

  function exportCompletedCSV() {
    const rows = [
      ['Date', 'Time', 'Title', 'Track', 'Owner', 'Location', 'Priority', 'Last Edited By'],
      ...completedEvents.map((ev) => [
        ev.date,
        `${ev.startTime || ''} - ${ev.endTime || ''}`,
        ev.title,
        ev.department,
        ev.assignee || '',
        ev.location || '',
        ev.priority || '',
        ev.updatedByName || '',
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `completed-tasks-archive-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-white border border-zinc-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 mb-1">
            <Archive className="w-3.5 h-3.5" />
            Completed Tasks Archive
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-950">
            Saved History ({completedEvents.length})
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Every completed council task is automatically saved here for reference and reporting.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCompletedCSV}
          disabled={completedEvents.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export Completed CSV
        </button>
      </div>

      <div className="rounded-xl bg-white border border-zinc-200 overflow-hidden">
        <div className="p-3.5 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search completed tasks..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-zinc-200 text-xs bg-zinc-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs bg-white font-medium text-zinc-700"
          >
            <option value="All">All Tracks</option>
            <option value="Media">Media</option>
            <option value="Operations">Operations (Tech)</option>
            <option value="Core Council">Core Council</option>
          </select>
        </div>

        {completedEvents.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-500/60 mx-auto mb-2" />
            <p className="text-sm font-semibold text-zinc-800">No completed tasks yet</p>
            <p className="text-xs text-zinc-400 mt-1">
              Mark any event&apos;s status as <strong>Completed</strong> and it will be saved here automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {completedEvents.map((ev) => {
              const meta = DEPARTMENT_META[ev.department] || DEPARTMENT_META.Media;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEvent(ev)}
                  className="w-full text-left px-4 py-3.5 hover:bg-zinc-50/80 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-1 self-stretch rounded-full ${meta.bar}`} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Completed
                        </span>
                        <span className="text-xs font-mono font-semibold text-zinc-500 tabular-nums">
                          {ev.date}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${meta.badge}`}>
                          {meta.shortLabel}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-zinc-950">{ev.title}</h4>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-zinc-500">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-zinc-400" />
                          {ev.startTime} – {ev.endTime}
                        </span>
                        {ev.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                            {ev.location}
                          </span>
                        )}
                        {ev.assignee && (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-zinc-400" />
                            {ev.assignee}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-left sm:text-right shrink-0 pl-4 sm:pl-0">
                    <span className="text-[10px] uppercase tracking-wider text-zinc-400 block">Saved by</span>
                    <span className="text-xs font-medium text-zinc-700">{ev.updatedByName}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
