import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { suggestionsApi } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { DESCRIPTION_MAX, SUGGESTION_CATEGORIES, TITLE_MAX } from "./suggestionUi";

export function SuggestionFormDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [touched, setTouched] = useState(false);

  const mutation = useMutation({
    mutationFn: suggestionsApi.create,
    onSuccess: () => {
      toast({ title: "Suggestion submitted", description: "Thank you. You can follow its status in this list." });
      setTitle("");
      setDescription("");
      setCategory("");
      setTouched(false);
      queryClient.invalidateQueries({ queryKey: ["suggestions", "me"] });
      onOpenChange(false);
    },
    onError: (e) => {
      toast({ title: "Could not submit", description: friendlyErrorText(e), variant: "destructive" });
    },
  });

  const errors = {
    title: !title.trim() ? "Enter a short title." : "",
    category: !category ? "Choose a category." : "",
    description: !description.trim() ? "Describe your idea so we can act on it." : "",
  };
  const hasError = Boolean(errors.title || errors.category || errors.description);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (hasError || mutation.isPending) return;
    mutation.mutate({ title: title.trim(), description: description.trim(), category });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !mutation.isPending && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a suggestion</DialogTitle>
          <DialogDescription>Share an idea to improve our community. The committee reviews every suggestion.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="sg-title">Title</Label>
            <Input
              id="sg-title"
              value={title}
              maxLength={TITLE_MAX}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Start a monthly blood donation camp"
              aria-invalid={touched && !!errors.title}
              autoComplete="off"
            />
            <div className="flex justify-between gap-3">
              {touched && errors.title ? (
                <p role="alert" className="text-sm text-destructive">{errors.title}</p>
              ) : <span />}
              <span className="text-xs text-muted-foreground tabular-nums">{title.length}/{TITLE_MAX}</span>
            </div>
          </div>

          <div className="space-y-2">
            <Label id="sg-cat-label">Category</Label>
            <div role="radiogroup" aria-labelledby="sg-cat-label" className="flex flex-wrap gap-2">
              {SUGGESTION_CATEGORIES.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCategory(c.id)}
                    className={cn(
                      "press tap-target min-h-[44px] rounded-full border px-4 text-sm font-medium select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground active:bg-muted",
                    )}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
            {touched && errors.category && <p role="alert" className="text-sm text-destructive">{errors.category}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="sg-desc">Description</Label>
            <Textarea
              id="sg-desc"
              value={description}
              maxLength={DESCRIPTION_MAX}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              placeholder="What should change, and how would it help members?"
              aria-invalid={touched && !!errors.description}
            />
            <div className="flex justify-between gap-3">
              {touched && errors.description ? (
                <p role="alert" className="text-sm text-destructive">{errors.description}</p>
              ) : <span />}
              <span className="text-xs text-muted-foreground tabular-nums">{description.length}/{DESCRIPTION_MAX}</span>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending} className="press gap-2">
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {mutation.isPending ? "Submitting..." : "Submit suggestion"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
