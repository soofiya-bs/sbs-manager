"use client";

import { CalendarClock } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";

import { Avatar, Badge } from "@/components/ui/primitives";
import type { ActionState } from "@/lib/action-state";
import type { Enums } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

import { PRIORITY_LABELS, PRIORITY_TONES, TASK_STATUS_LABELS } from "./labels";

type Status = Enums<"task_status">;
const COLUMNS: Status[] = ["todo", "in_progress", "review", "done"];

export type BoardTask = {
  id: string;
  title: string;
  status: Status;
  priority: Enums<"task_priority">;
  due_on: string | null;
  assignee: string | null;
  milestone: string | null;
  overdue: boolean;
  dueLabel: string | null;
};

const columnStyles: Record<Status, string> = {
  todo: "bg-slate-50/80",
  in_progress: "bg-brand-50/70",
  review: "bg-amber-50/60",
  done: "bg-emerald-50/60",
};

export function KanbanBoard({
  tasks,
  move,
}: {
  tasks: BoardTask[];
  move: (taskId: string, status: string) => Promise<ActionState>;
}) {
  const [optimistic, applyMove] = useOptimistic(tasks, (current, change: { id: string; status: Status }) =>
    current.map((t) => (t.id === change.id ? { ...t, status: change.status } : t)),
  );
  const [, startTransition] = useTransition();
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);

  function moveTo(id: string, status: Status) {
    const task = optimistic.find((t) => t.id === id);
    if (!task || task.status === status) return;
    setError(null);
    startTransition(async () => {
      applyMove({ id, status });
      const result = await move(id, status);
      if (result.status === "error") setError(result.message ?? "The task could not be moved.");
    });
  }

  return (
    <div>
      {error && (
        <p role="alert" className="mb-3 rounded-2xl bg-rose-50 px-4 py-2 text-sm text-rose-800 ring-1 ring-rose-200">
          {error}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((column) => {
          const items = optimistic.filter((t) => t.status === column);
          return (
            <section
              key={column}
              aria-label={TASK_STATUS_LABELS[column]}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                setOver(column);
              }}
              onDragLeave={() => setOver((c) => (c === column ? null : c))}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/task-id");
                setOver(null);
                setDragging(null);
                if (id) moveTo(id, column);
              }}
              className={cn(
                "rounded-card flex min-h-64 flex-col p-3 ring-1 ring-white transition-shadow",
                columnStyles[column],
                over === column && "ring-brand-400 ring-2",
              )}
            >
              <h2 className="text-ink mb-3 flex items-center justify-between px-1 text-sm font-semibold">
                {TASK_STATUS_LABELS[column]}
                <span className="text-muted rounded-full bg-white px-2 py-0.5 text-xs font-medium">{items.length}</span>
              </h2>
              <ul className="flex flex-1 flex-col gap-2">
                {items.map((task) => (
                  <li
                    key={task.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/task-id", task.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(task.id);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                    className={cn(
                      "group ring-line/70 rounded-2xl bg-white p-3 shadow-sm ring-1 transition-opacity",
                      "cursor-grab active:cursor-grabbing",
                      dragging === task.id && "opacity-50",
                    )}
                  >
                    <Link
                      href={`/tasks/${task.id}`}
                      className={cn(
                        "text-ink block text-sm font-medium hover:underline",
                        task.status === "done" && "text-muted line-through",
                      )}
                    >
                      {task.title}
                    </Link>
                    {task.milestone && <p className="text-muted mt-0.5 truncate text-xs">{task.milestone}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {task.priority !== "medium" && (
                        <Badge tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
                      )}
                      {task.dueLabel && (
                        <span
                          className={cn(
                            "flex items-center gap-1 text-xs",
                            task.overdue && task.status !== "done" ? "font-medium text-rose-700" : "text-muted",
                          )}
                        >
                          <CalendarClock className="size-3.5" aria-hidden />
                          {task.overdue && task.status !== "done" ? `Overdue · ${task.dueLabel}` : task.dueLabel}
                        </span>
                      )}
                      <span className="ml-auto flex items-center gap-2">
                        <label className="sr-only" htmlFor={`move-${task.id}`}>
                          Move {task.title}
                        </label>
                        <select
                          id={`move-${task.id}`}
                          value={task.status}
                          onChange={(e) => moveTo(task.id, e.target.value as Status)}
                          className="text-muted hover:text-ink focus:text-ink focus:ring-brand-200 h-7 rounded-full border-0 bg-transparent pr-6 pl-2 text-xs focus:ring-2"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c} value={c}>
                              {c === task.status ? TASK_STATUS_LABELS[c] : `Move to ${TASK_STATUS_LABELS[c]}`}
                            </option>
                          ))}
                        </select>
                        {task.assignee ? (
                          <span title={task.assignee}>
                            <Avatar name={task.assignee} size="sm" />
                          </span>
                        ) : (
                          <span className="text-muted text-xs">Unassigned</span>
                        )}
                      </span>
                    </div>
                  </li>
                ))}
                {items.length === 0 && (
                  <li className="text-muted grid flex-1 place-items-center rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs">
                    {dragging ? "Drop here" : "Nothing here"}
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
