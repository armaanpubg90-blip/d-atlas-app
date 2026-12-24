import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";

import { ProgressBar } from "@/components/app/charts";
import { Card, CardTitle, ConfirmDelete, Empty, Field, FormDialog, LoadError, LoadingBlocks, PageHeader, Stat } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  useAddLesson,
  useAddSession,
  useBooks,
  useDeleteBook,
  useDeleteLesson,
  useDeleteSession,
  useLessons,
  useSaveBook,
  useSessions,
  type Book,
  type BookLesson,
  type ReadingSession,
} from "@/lib/data";
import { prettyDate, shiftKey, todayKey } from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/reading")({
  head: () => ({ meta: [{ title: "Reading — LIFE OS" }, { name: "description", content: "Track books, pages and reading sessions, and keep the lessons you learn." }] }),
  component: ReadingPage,
});

const STATUS: Record<string, string> = { reading: "Reading", finished: "Finished", paused: "Paused", planned: "To read" };

function ReadingPage() {
  const books = useBooks();
  const sessions = useSessions();
  const lessons = useLessons();
  const saveBook = useSaveBook();
  const deleteBook = useDeleteBook();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Book | null>(null);
  const [form, setForm] = useState({ title: "", author: "", pages: "", status: "reading" });
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Book | null>(null);

  const today = todayKey();
  const error = books.error ?? sessions.error ?? lessons.error;
  const loading = books.isLoading || sessions.isLoading || lessons.isLoading;

  const openForm = (book: Book | null) => {
    setEditing(book);
    setForm(book ? { title: book.title, author: book.author, pages: book.total_pages === null ? "" : String(book.total_pages), status: book.status } : { title: "", author: "", pages: "", status: "reading" });
    setFormOpen(true);
  };

  const all = sessions.data ?? [];
  const pagesByBook = new Map<string, number>();
  for (const s of all) pagesByBook.set(s.book_id, (pagesByBook.get(s.book_id) ?? 0) + s.pages_read);
  const pagesSince = (days: number) => all.filter((s) => s.session_date > shiftKey(today, -days)).reduce((a, s) => a + s.pages_read, 0);
  const selected = books.data?.find((b) => b.id === openId) ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Reading and learning"
        title="Reading"
        action={
          <Button size="sm" className="rounded-full" onClick={() => openForm(null)}>
            <Plus aria-hidden="true" /> Add book
          </Button>
        }
      />

      {error ? (
        <LoadError
          error={error}
          onRetry={() => {
            void books.refetch();
            void sessions.refetch();
            void lessons.refetch();
          }}
        />
      ) : loading ? (
        <LoadingBlocks />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Pages, 7 days" value={pagesSince(7)} />
            <Stat label="Pages, 30 days" value={pagesSince(30)} />
            <Stat label="Sessions" value={all.length} hint="All time" />
            <Stat label="Books finished" value={(books.data ?? []).filter((b) => b.status === "finished").length} hint={`${lessons.data?.length ?? 0} lessons saved`} />
          </div>

          {(books.data ?? []).length === 0 ? (
            <Card>
              <Empty icon={BookOpen} title="No books yet" text="Add the book you're reading to start logging pages and lessons." action={<Button onClick={() => openForm(null)}>Add your first book</Button>} />
            </Card>
          ) : (
            <ul className="space-y-3">
              {(books.data ?? []).map((b) => {
                const read = pagesByBook.get(b.id) ?? 0;
                const pct = b.total_pages ? Math.min(Math.round((read / b.total_pages) * 100), 100) : null;
                return (
                  <li key={b.id}>
                    <button type="button" onClick={() => setOpenId(b.id)} className="surface block w-full p-5 text-left transition-colors hover:border-input focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                        <div className="min-w-0">
                          <h2 className="font-display truncate text-2xl leading-tight">{b.title}</h2>
                          <p className="mt-0.5 truncate text-sm text-muted-foreground">{b.author || "Unknown author"}</p>
                        </div>
                        <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground">{STATUS[b.status] ?? b.status}</span>
                      </div>
                      <div className="mt-4">
                        <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                          <span className="tabular-nums">{b.total_pages ? `${read} of ${b.total_pages} pages` : `${read} pages read`}</span>
                          {pct !== null ? <span className="tabular-nums">{pct}%</span> : null}
                        </div>
                        {pct !== null ? <ProgressBar value={pct} /> : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <FormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        title={editing ? "Edit book" : "Add book"}
        description="Total pages lets LIFE OS show how far through the book you are."
        submitting={saveBook.isPending}
        onSubmit={() => {
          const title = form.title.trim();
          if (!title) return;
          saveBook.mutate(
            { ...(editing ? { id: editing.id } : {}), title, author: form.author.trim(), total_pages: form.pages === "" ? null : Math.round(Number(form.pages)), status: form.status },
            { onSuccess: () => setFormOpen(false) },
          );
        }}
      >
        <Field label="Title" htmlFor="b-title">
          <Input id="b-title" required maxLength={160} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
        </Field>
        <Field label="Author" htmlFor="b-author">
          <Input id="b-author" maxLength={120} value={form.author} onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Total pages" htmlFor="b-pages">
            <Input id="b-pages" type="number" inputMode="numeric" min={1} value={form.pages} onChange={(e) => setForm((f) => ({ ...f, pages: e.target.value }))} />
          </Field>
          <Field label="Status" htmlFor="b-status">
            <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
              <SelectTrigger id="b-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS).map(([id, label]) => (
                  <SelectItem key={id} value={id}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </FormDialog>

      {selected ? (
        <BookDetail
          book={selected}
          sessions={all.filter((s) => s.book_id === selected.id)}
          lessons={(lessons.data ?? []).filter((l) => l.book_id === selected.id)}
          onClose={() => setOpenId(null)}
          onEdit={() => {
            setOpenId(null);
            openForm(selected);
          }}
          onDelete={() => {
            setOpenId(null);
            setDeleting(selected);
          }}
        />
      ) : null}

      <ConfirmDelete
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete "${deleting?.title ?? ""}"?`}
        text="This removes the book with all of its reading sessions and lessons. It can't be undone."
        onConfirm={() => {
          if (deleting) deleteBook.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

function BookDetail({ book, sessions, lessons, onClose, onEdit, onDelete }: { book: Book; sessions: ReadingSession[]; lessons: BookLesson[]; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const addSession = useAddSession();
  const deleteSession = useDeleteSession();
  const addLesson = useAddLesson();
  const deleteLesson = useDeleteLesson();
  const today = todayKey();
  const [date, setDate] = useState(today);
  const [pages, setPages] = useState("");
  const [minutes, setMinutes] = useState("");
  const [lesson, setLesson] = useState("");
  const read = sessions.reduce((a, s) => a + s.pages_read, 0);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">{book.title}</DialogTitle>
          <DialogDescription>
            {book.author || "Unknown author"} · {book.total_pages ? `${read} of ${book.total_pages} pages` : `${read} pages read`}
          </DialogDescription>
        </DialogHeader>

        <section>
          <CardTitle>Log a reading session</CardTitle>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const n = Math.round(Number(pages));
              if (pages === "" || n <= 0) return;
              addSession.mutate(
                { book_id: book.id, session_date: date, pages_read: n, minutes: minutes === "" ? null : Math.round(Number(minutes)), note: "" },
                {
                  onSuccess: () => {
                    setPages("");
                    setMinutes("");
                  },
                },
              );
            }}
          >
            <div className="grid grid-cols-3 gap-2">
              <Field label="Date" htmlFor="rs-date">
                <Input id="rs-date" type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} className="px-2" />
              </Field>
              <Field label="Pages" htmlFor="rs-pages">
                <Input id="rs-pages" type="number" inputMode="numeric" required min={1} value={pages} onChange={(e) => setPages(e.target.value)} />
              </Field>
              <Field label="Minutes" htmlFor="rs-min">
                <Input id="rs-min" type="number" inputMode="numeric" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
              </Field>
            </div>
            <Button type="submit" variant="secondary" className="w-full" disabled={addSession.isPending}>
              {addSession.isPending ? "Saving…" : "Save session"}
            </Button>
          </form>
        </section>

        <section>
          <CardTitle aside={`${sessions.length} total`}>Reading history</CardTitle>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sessions recorded for this book yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {sessions.map((s) => (
                <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2">
                  <p className="truncate text-sm">
                    <span className="tabular-nums">{s.pages_read} pages</span>
                    <span className="text-muted-foreground">
                      {s.minutes ? ` · ${s.minutes} min` : ""} · {prettyDate(s.session_date)}
                    </span>
                  </p>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete session from ${prettyDate(s.session_date)}`} onClick={() => deleteSession.mutate(s.id)}>
                    <X className="text-muted-foreground" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <CardTitle aside={`${lessons.length} saved`}>Important lessons</CardTitle>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const content = lesson.trim();
              if (!content) return;
              addLesson.mutate({ book_id: book.id, content }, { onSuccess: () => setLesson("") });
            }}
          >
            <Textarea aria-label="New lesson" rows={2} maxLength={1000} value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="An idea from this book worth keeping" />
            <Button type="submit" variant="secondary" className="w-full" disabled={addLesson.isPending || lesson.trim() === ""}>
              Save lesson
            </Button>
          </form>
          {lessons.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {lessons.map((l) => (
                <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 border-l border-primary/40 pl-3">
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">{l.content}</p>
                  <Button variant="ghost" size="icon-sm" aria-label="Delete lesson" onClick={() => deleteLesson.mutate(l.id)}>
                    <X className="text-muted-foreground" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <div className="flex gap-2 border-t border-border pt-4">
          <Button variant="outline" className="flex-1" onClick={onEdit}>
            <Pencil aria-hidden="true" /> Edit book
          </Button>
          <Button variant="outline" className="flex-1 text-destructive hover:text-destructive" onClick={onDelete}>
            <Trash2 aria-hidden="true" /> Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
