import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { NotebookPen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Card, ConfirmDelete, Empty, Field, FormDialog, LoadError, LoadingBlocks, PageHeader } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDeleteJournal, useJournal, useSaveJournal, type JournalEntry } from "@/lib/data";
import { fromKey, todayKey } from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/journal")({
  validateSearch: (s: Record<string, unknown>): { q?: string } => {
    const q = s["q"];
    return typeof q === "string" && q !== "" ? { q } : {};
  },
  head: () => ({ meta: [{ title: "Journal — D-Atlas" }, { name: "description", content: "Write daily entries with achievements, lessons and areas to improve, and search past entries." }] }),
  component: JournalPage,
});

const blank = () => ({ entry_date: todayKey(), title: "", content: "", achievements: "", lessons: "", improvements: "" });

function JournalPage() {
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [term, setTerm] = useState(q);
  const list = useJournal(q);
  const save = useSaveJournal();
  const remove = useDeleteJournal();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [form, setForm] = useState(blank);
  const [deleting, setDeleting] = useState<JournalEntry | null>(null);

  // The search box updates the address after a short pause, so results follow typing without a request per key.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const next = term.trim();
      if (next !== q) void navigate({ to: ".", search: next ? { q: next } : {}, replace: true });
    }, 300);
    return () => window.clearTimeout(id);
  }, [term, q, navigate]);

  const entries = list.data?.pages.flat() ?? [];
  const groups = new Map<string, JournalEntry[]>();
  for (const e of entries) {
    const month = e.entry_date.slice(0, 7);
    groups.set(month, [...(groups.get(month) ?? []), e]);
  }

  const openForm = (entry: JournalEntry | null) => {
    setEditing(entry);
    setForm(entry ? { entry_date: entry.entry_date, title: entry.title, content: entry.content, achievements: entry.achievements, lessons: entry.lessons, improvements: entry.improvements } : blank());
    setOpen(true);
  };
  const set = (key: keyof ReturnType<typeof blank>) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const hasText = [form.title, form.content, form.achievements, form.lessons, form.improvements].some((v) => v.trim() !== "");

  return (
    <div>
      <PageHeader
        eyebrow="Reflection"
        title="Journal"
        action={
          <Button size="sm" className="rounded-full" onClick={() => openForm(null)}>
            <Plus aria-hidden="true" /> New entry
          </Button>
        }
      />

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
        <Input type="search" aria-label="Search journal entries" placeholder="Search your entries" value={term} onChange={(e) => setTerm(e.target.value)} className="h-11 pl-9" />
      </div>

      {list.error ? (
        <LoadError error={list.error} onRetry={() => void list.refetch()} />
      ) : list.isLoading ? (
        <LoadingBlocks />
      ) : entries.length === 0 ? (
        <Card>
          {q ? (
            <Empty icon={Search} title="No entries match" text={`Nothing in your journal contains "${q}".`} action={<Button variant="outline" onClick={() => setTerm("")}>Clear search</Button>} />
          ) : (
            <Empty icon={NotebookPen} title="Your journal is empty" text="Write down what you achieved, what you learned and what to improve." action={<Button onClick={() => openForm(null)}>Write your first entry</Button>} />
          )}
        </Card>
      ) : (
        <div className="space-y-6">
          {[...groups.entries()].map(([month, items]) => (
            <section key={month} aria-label={format(fromKey(`${month}-01`), "MMMM yyyy")}>
              <h2 className="eyebrow mb-3 px-1">{format(fromKey(`${month}-01`), "MMMM yyyy")}</h2>
              <div className="space-y-3">
                {items.map((e) => (
                  <article key={e.id} className="surface p-5">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{format(fromKey(e.entry_date), "EEEE, d MMMM")}</p>
                        {e.title ? <h3 className="font-display mt-1 truncate text-2xl">{e.title}</h3> : null}
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button variant="ghost" size="icon-sm" aria-label="Edit entry" onClick={() => openForm(e)}>
                          <Pencil className="text-muted-foreground" aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" aria-label="Delete entry" onClick={() => setDeleting(e)}>
                          <Trash2 className="text-muted-foreground" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    {e.content ? <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{e.content}</p> : null}
                    <dl className="mt-4 space-y-3">
                      {(
                        [
                          ["Achievements", e.achievements],
                          ["Lessons learned", e.lessons],
                          ["To improve", e.improvements],
                        ] as const
                      ).map(([label, value]) =>
                        value ? (
                          <div key={label} className="border-l border-primary/40 pl-3">
                            <dt className="eyebrow">{label}</dt>
                            <dd className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{value}</dd>
                          </div>
                        ) : null,
                      )}
                    </dl>
                  </article>
                ))}
              </div>
            </section>
          ))}
          {list.hasNextPage ? (
            <Button variant="outline" className="w-full" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              {list.isFetchingNextPage ? "Loading…" : "Load older entries"}
            </Button>
          ) : null}
        </div>
      )}

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? "Edit entry" : "New entry"}
        description="Fill in whichever parts are useful today."
        submitting={save.isPending}
        onSubmit={() => {
          if (!hasText) return;
          save.mutate(
            {
              ...(editing ? { id: editing.id } : {}),
              entry_date: form.entry_date,
              title: form.title.trim(),
              content: form.content.trim(),
              achievements: form.achievements.trim(),
              lessons: form.lessons.trim(),
              improvements: form.improvements.trim(),
            },
            { onSuccess: () => setOpen(false) },
          );
        }}
      >
        <Field label="Date" htmlFor="j-date">
          <Input id="j-date" type="date" required max={todayKey()} value={form.entry_date} onChange={set("entry_date")} />
        </Field>
        <Field label="Title (optional)" htmlFor="j-title">
          <Input id="j-title" maxLength={120} value={form.title} onChange={set("title")} />
        </Field>
        <Field label="Reflection" htmlFor="j-content">
          <Textarea id="j-content" rows={4} value={form.content} onChange={set("content")} placeholder="How did today go?" />
        </Field>
        <Field label="Achievements" htmlFor="j-ach">
          <Textarea id="j-ach" rows={2} value={form.achievements} onChange={set("achievements")} placeholder="What went well" />
        </Field>
        <Field label="Lessons learned" htmlFor="j-les">
          <Textarea id="j-les" rows={2} value={form.lessons} onChange={set("lessons")} placeholder="What today taught you" />
        </Field>
        <Field label="Mistakes and areas to improve" htmlFor="j-imp">
          <Textarea id="j-imp" rows={2} value={form.improvements} onChange={set("improvements")} placeholder="What you'd do differently" />
        </Field>
        {!hasText ? <p className="text-xs text-muted-foreground">Write something in at least one field to save.</p> : null}
      </FormDialog>

      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this entry?"
        text="The entry will be removed permanently."
        onConfirm={() => {
          if (deleting) remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}
