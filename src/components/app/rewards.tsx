import { useState } from "react";
import { Award, ChevronRight, Lock } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Card, CardTitle, LoadError, LoadingBlocks } from "./ui";
import { ProgressBar } from "./charts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useCustomQuotes, useSaveCustomQuote, useDeleteCustomQuote, useRewards, useRewardAction, useRewardYear } from "@/lib/data";
import { ENCHANTMENTS, HEROES, RANKS, downloadRewardCard, hasReward, nextRank, visibleHero, type Rewards } from "@/lib/rewards";
import { shiftKey, shortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function Emblem({ name, className }: { name: string; className?: string }) {
  const hero = HEROES.find((h) => h.name === name);
  return <svg viewBox="0 0 64 64" className={cn("size-14 text-primary", className)} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={`${name} emblem`}>
    {hero ? <path d={hero.path} /> : name === "Ember" ? <path d="M32 7 C35 20 49 24 47 39 C45 55 19 56 16 40 C13 27 26 21 25 13 C28 19 31 23 32 27 M32 33 C21 46 37 54 39 43" /> : name === "Atlas" ? <><circle cx="32" cy="32" r="24" /><ellipse cx="32" cy="32" rx="11" ry="24" /><path d="M8 32 H56 M12 19 H52 M12 45 H52" /></> : <><circle cx="32" cy="32" r="23" strokeWidth={name === "Anchor" ? 3 : 1.6} strokeDasharray={name === "Iron Will" ? "8 5" : undefined} />{["Momentum", "Unbroken", "Summit"].includes(name) && <circle cx="32" cy="32" r="17" />}<path d={name === "Summit" ? "M17 39 32 19 47 39 Z" : "M23 33 29 39 42 25"} />{name === "Unbroken" && <rect x="3" y="3" width="58" height="58" rx="8" />}</>}
  </svg>;
}

export function RewardNotice() {
  const rewards = useRewards(); const action = useRewardAction();
  const pending = rewards.data?.awards.filter((a) => a.seen_at === null && a.award !== "Starter") ?? [];
  return <Dialog open={pending.length > 0} onOpenChange={(open) => { if (!open) action.mutate({ _ack: true }); }}>
    <DialogContent className="reward-notice rounded-2xl border-primary/40">
      <p className="eyebrow">Earned, not given</p>
      <DialogTitle className="font-display text-3xl">A new milestone</DialogTitle>
      <DialogDescription>Your collection has grown. These rewards stay unlocked, even after a missed day.</DialogDescription>
      <div className="flex flex-wrap gap-5">{pending.map((a) => <div key={a.award}><Emblem name={a.award} /><p className="mt-2 text-sm">{a.award}</p></div>)}</div>
      <Button disabled={action.isPending} onClick={() => action.mutate({ _ack: true })}>Keep going</Button>
      {action.error && <p role="alert" className="text-sm text-destructive">Could not save the acknowledgement. Try again.</p>}
    </DialogContent>
  </Dialog>;
}

export function RewardSummary() {
  const q = useRewards();
  if (q.error) return <Card><p className="text-sm text-muted-foreground">Points could not load.</p><Button variant="ghost" onClick={() => void q.refetch()}>Retry points</Button></Card>;
  if (!q.data) return <LoadingBlocks rows={1} />;
  const d = q.data;
  return <Card><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div><p className="eyebrow">{d.rank}</p><p className="mt-2 text-2xl tabular-nums">{d.daily}<span className="text-sm text-muted-foreground"> / 110 today</span></p><p className="mt-1 text-xs text-muted-foreground">{d.total.toLocaleString()} earned points · {d.streak} day protected streak</p></div><Link to="/profile" className="inline-flex min-h-11 items-center text-sm text-primary">Collection <ChevronRight className="size-4" /></Link></div>{visibleHero(d) && <p className="mt-3 text-sm text-primary">{visibleHero(d)}</p>}</Card>;
}

export function RewardsCollection() {
  const q = useRewards(); const action = useRewardAction();
  if (q.error) return <LoadError error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return <LoadingBlocks rows={2} />;
  const d = q.data; const next = nextRank(d);
  const yesterday = shiftKey(d.today, -1);
  const canRest = d.restBalance > 0 && !d.history.some((h) => h.day === yesterday) && d.history.some((h) => h.day === shiftKey(yesterday, -1));
  return <section aria-label="Your progression" className={cn("space-y-6", hasReward(d, "Unbroken") && "rounded-2xl border border-primary/40 p-4", d.account.atlas_theme && "atlas-profile")}>
    <Card><CardTitle aside={<Award className="size-4 text-primary" />}>Your progression</CardTitle><div className="flex items-center gap-4"><Emblem name={hasReward(d, "Atlas") ? "Atlas" : d.rank} /><div><h2 className="font-display text-3xl">{d.rank}</h2><p className="text-sm tabular-nums text-muted-foreground">{d.total.toLocaleString()} lifetime points · {d.daily}/110 today</p></div></div><div className="mt-5 space-y-2"><ProgressBar value={next ? Math.min(100, d.total / next.points * 100) : 100} /><p className="text-xs text-muted-foreground">{next ? `${next.points - d.total} points to ${next.name}` : "Atlas reached. Keep building yourself."}</p></div><p className="mt-4 text-xs leading-relaxed text-muted-foreground">10 per habit (up to 5) · exercise 20 · journal 15 · reading 15 · sleep 10. Only entries saved on their date or the next two days score. A completed streak day means at least one habit checked. Rest days never earn points.</p><p className="mt-2 text-xs text-muted-foreground">Reward calendar: {d.account.timezone}. Awards stay unlocked; core tracking is always available.</p></Card>
    <Card><CardTitle>Ranks</CardTitle><ul className="space-y-3">{RANKS.map((r) => <li key={r.name} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3", hasReward(d,r.name) ? "border-primary/35" : "border-border")}><div><p className="text-sm">{r.name} <span className="text-xs text-muted-foreground">· {r.points.toLocaleString()}</span></p><p className="mt-1 text-xs text-muted-foreground">{r.reward}</p></div>{hasReward(d,r.name) ? <span className="text-xs text-primary">Earned</span> : <Lock className="size-4 text-muted-foreground" aria-label="Locked" />}</li>)}</ul></Card>
    <div><h2 className="font-display mb-3 text-2xl">Streak Enchantments</h2><p className="mb-4 text-sm text-muted-foreground">{d.streak} day streak · {d.best} best. Swipe to explore your permanent collection.</p><div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3" tabIndex={0} role="region" aria-label="Enchantment collection">{ENCHANTMENTS.map((e) => <article key={e.name} className={cn("surface min-w-44 snap-start p-5",hasReward(d,e.name) ? "border-primary/40" : "opacity-60")}><Emblem name={e.name} /><h3 className="mt-4 text-sm font-medium">{e.name}</h3><p className="mt-1 text-xs text-muted-foreground">{e.days} days · {e.reward}</p><p className="mt-3 text-xs text-primary">{hasReward(d,e.name) ? "Permanently earned" : "Not yet earned"}</p></article>)}</div></div>
    <Card><CardTitle aside={`${d.restBalance} / 2 held`}>Rest days</CardTitle><p className="text-sm text-muted-foreground">Every 14 completed habit days earns one rest day. Hold up to two. Protect yesterday if it was the first missed day in your streak.</p><Button variant="outline" className="mt-4 w-full" disabled={!canRest || action.isPending} onClick={() => action.mutate({ _rest: yesterday })}>Use rest for yesterday</Button><div className="mt-4 flex flex-wrap gap-2" aria-label="Recent streak history">{d.history.length === 0 ? <p className="text-sm text-muted-foreground">No completed days yet.</p> : d.history.map((h) => <span key={h.day} className={cn("rounded-md border px-2 py-1 text-xs", h.state === "rest" ? "border-primary/40 text-primary" : "border-border text-muted-foreground")}>{shortDate(h.day)} · {h.state === "rest" ? "Rest" : "Done"}</span>)}</div></Card>
    <Card><CardTitle>Hero titles</CardTitle><p className="mb-5 text-sm text-muted-foreground">Earned from the last 30 days. Choose one to show on Home. A title expires when its recent records no longer qualify.</p><div className="grid gap-3 sm:grid-cols-2">{HEROES.map((h) => { const earned = d.titles.includes(h.name); return <button type="button" key={h.name} aria-pressed={visibleHero(d)===h.name} disabled={!earned || action.isPending} onClick={() => action.mutate({ _title: h.name })} className={cn("rounded-xl border p-4 text-left transition-colors disabled:opacity-60", earned ? "border-primary/40" : "border-border",visibleHero(d)===h.name && "bg-primary/5")}><Emblem name={h.name} /><span className="mt-3 block text-sm font-medium">{h.name}</span><span className="mt-1 block text-xs text-muted-foreground">{h.rule}</span><span className="mt-3 block text-xs text-primary">{earned ? visibleHero(d)===h.name ? "Selected" : "Choose title" : "Not yet earned"}</span></button>; })}</div>{visibleHero(d) && <Button variant="ghost" className="mt-3" onClick={() => action.mutate({ _title: "" })}>Clear title</Button>}</Card>
    <Card><CardTitle>Accent colours</CardTitle><div className="flex flex-wrap gap-2">{["sand","sage","slate"].map((accent) => <Button key={accent} variant={d.account.accent===accent ? "secondary" : "outline"} aria-pressed={d.account.accent===accent} disabled={action.isPending || (accent!=="sand" && !hasReward(d,"Steady"))} onClick={() => action.mutate({ _accent: accent })}>{accent}</Button>)}</div><p className="mt-3 text-xs text-muted-foreground">Extra accents unlock at Steady. Earned item borders stay sand.</p>{hasReward(d,"Atlas") && <Button variant="outline" className="mt-4" aria-pressed={d.account.atlas_theme} onClick={() => action.mutate({ _theme: !d.account.atlas_theme })}>Atlas profile theme {d.account.atlas_theme ? "on" : "off"}</Button>}</Card>
    {hasReward(d,"Disciplined") && <CustomQuotes />}
    <Card><CardTitle>Share your progress</CardTitle><p className="text-sm text-muted-foreground">Choose to download a card. Nothing is posted automatically; no email or account details are included.</p><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" disabled={!hasReward(d,"Relentless")} onClick={() => downloadRewardCard(d)}>Download progress card</Button><Button variant="outline" disabled={!hasReward(d,"Summit")} onClick={() => downloadRewardCard(d,true)}>Download summit card</Button></div><p className="mt-3 text-xs text-muted-foreground">Progress: Relentless · Summit: 100-day Enchantment. Downloads are SVG images.</p></Card>
    {hasReward(d,"Master") && <YearReview />}
    {action.error && <p role="alert" className="text-sm text-destructive">{action.error.message}</p>}
  </section>;
}
function CustomQuotes() {
  const q = useCustomQuotes(); const save = useSaveCustomQuote(); const remove = useDeleteCustomQuote(); const [text,setText] = useState(""); const [author,setAuthor] = useState("");
  return <Card><CardTitle>Your quote collection</CardTitle><form className="space-y-3" onSubmit={(e) => {e.preventDefault();save.mutate({text:text.trim(),author:author.trim()},{onSuccess:() => {setText("");setAuthor("");}});}}><Input aria-label="Custom quote" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} required placeholder="Words worth keeping" /><Input aria-label="Quote author" value={author} maxLength={100} onChange={(e) => setAuthor(e.target.value)} placeholder="Author (optional)" /><Button variant="secondary" disabled={save.isPending || !text.trim()}>Save quote</Button></form>{q.error ? <p role="alert" className="mt-4 text-sm">Could not load quotes.</p> : <ul className="mt-5 space-y-4">{q.data?.map((quote) => <li key={quote.id} className="border-t border-border pt-3"><blockquote className="font-display text-xl">“{quote.text}”</blockquote><p className="mt-1 text-xs text-muted-foreground">{quote.author || "Personal collection"}</p><Button variant="ghost" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(quote.id)}>Remove quote</Button></li>)}</ul>}</Card>;
}
function YearReview() {
  const [year,setYear] = useState(new Date().getFullYear()); const q=useRewardYear(year);
  return <Card><CardTitle>Year in review</CardTitle><Input type="number" aria-label="Review year" min={2000} max={new Date().getFullYear()} value={year} onChange={(e) => {const y=Number(e.target.value);if(y>=2000 && y<=new Date().getFullYear()) setYear(y);}} />{q.error ? <p role="alert" className="mt-4 text-sm">Year review could not load.</p> : !q.data ? <p className="mt-4 text-sm">Loading review…</p> : <dl className="mt-4 grid grid-cols-2 gap-4">{Object.entries(q.data).map(([label,value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl tabular-nums">{value===null ? "—" : value.toLocaleString()}</dd></div>)}</dl>}</Card>;
}
