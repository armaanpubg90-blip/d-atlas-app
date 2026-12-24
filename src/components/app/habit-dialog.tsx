import { useEffect, useState } from "react";

import { Field, FormDialog } from "@/components/app/ui";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useSaveHabit, type Habit } from "@/lib/data";

export const HABIT_CATEGORIES = [
  { id: "general", label: "Discipline" },
  { id: "wellness", label: "Wellness" },
  { id: "learning", label: "Learning" },
  { id: "mindset", label: "Mindset" },
] as const;

export const categoryLabel = (id: string): string => HABIT_CATEGORIES.find((c) => c.id === id)?.label ?? "Discipline";

export function HabitDialog({
  open,
  onOpenChange,
  habit,
  defaultCategory = "general",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit?: Habit | null;
  defaultCategory?: string;
}) {
  const save = useSaveHabit();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(defaultCategory);

  useEffect(() => {
    if (!open) return;
    setName(habit?.name ?? "");
    setDescription(habit?.description ?? "");
    setCategory(habit?.category ?? defaultCategory);
  }, [open, habit, defaultCategory]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={habit ? "Edit habit" : "New habit"}
      description={habit ? "Changes keep the habit's existing records." : "A habit is something you aim to do every day."}
      submitting={save.isPending}
      onSubmit={() => {
        const trimmed = name.trim();
        if (!trimmed) return;
        save.mutate(
          { ...(habit ? { id: habit.id } : {}), name: trimmed, description: description.trim(), category },
          { onSuccess: () => onOpenChange(false) },
        );
      }}
    >
      <Field label="Name" htmlFor="habit-name">
        <Input id="habit-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sleep before 11pm" />
      </Field>
      <Field label="Area" htmlFor="habit-category">
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger id="habit-category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {HABIT_CATEGORIES.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Note (optional)" htmlFor="habit-description">
        <Textarea id="habit-description" rows={2} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why it matters, or how you'll do it" />
      </Field>
    </FormDialog>
  );
}
