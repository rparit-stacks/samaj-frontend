import { useMemo, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Hash, X } from "lucide-react";
import { communityApi, type CommunityTagWithCount } from "@/lib/api";
import { cn } from "@/lib/utils";

export const MAX_TAGS = 5;
export const MAX_TAG_LENGTH = 30;

export function cleanTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, "")
    .replace(/\s+/g, "-")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, MAX_TAG_LENGTH);
}

interface TagChipInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
}

/** Chip input: Enter or comma adds, x removes, suggestions come from the real popular-tags API. */
export function TagChipInput({ value, onChange }: TagChipInputProps) {
  const [text, setText] = useState("");
  const full = value.length >= MAX_TAGS;

  const { data: popular = [] } = useQuery<CommunityTagWithCount[]>({
    queryKey: ["community", "tags"],
    queryFn: () => communityApi.getTopTags(15),
    staleTime: 60_000,
  });

  const suggestions = useMemo(() => {
    const q = cleanTag(text).toLowerCase();
    const taken = new Set(value.map((v) => v.toLowerCase()));
    return popular
      .filter((t) => !taken.has(t.name.toLowerCase()) && !taken.has(t.slug.toLowerCase()))
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q))
      .slice(0, 8);
  }, [popular, text, value]);

  const add = (raw: string) => {
    const tag = cleanTag(raw);
    setText("");
    if (!tag || full) return;
    if (value.some((v) => v.toLowerCase() === tag.toLowerCase())) return;
    onChange([...value, tag]);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(text);
    } else if (e.key === "Backspace" && !text && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border-[1.5px] border-input bg-card px-3 py-2 focus-within:ring-2 focus-within:ring-ring">
        {value.map((tag) => (
          <span key={tag} className="inline-flex h-8 items-center gap-1 rounded-full bg-primary/10 pl-3 pr-1 text-sm font-medium text-primary">
            #{tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((t) => t !== tag))}
              aria-label={`Remove tag ${tag}`}
              className="press relative flex h-6 w-6 items-center justify-center rounded-full after:absolute after:-inset-2 after:content-['']"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </span>
        ))}
        <input
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            if (v.includes(",")) add(v.split(",")[0]);
            else setText(v);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => text.trim() && add(text)}
          disabled={full}
          maxLength={MAX_TAG_LENGTH + 1}
          enterKeyHint="done"
          autoCapitalize="none"
          autoCorrect="off"
          aria-label="Add a tag"
          placeholder={full ? `Up to ${MAX_TAGS} tags` : value.length ? "Add another" : "e.g. wedding"}
          className="h-8 min-w-[7rem] flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/70 disabled:cursor-not-allowed"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {value.length}/{MAX_TAGS} tags. Press Enter or comma to add. Letters, numbers, - and _ only.
      </p>
      {!full && suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Popular tags">
          {suggestions.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => add(t.name)}
              className={cn(
                "press relative inline-flex h-9 items-center gap-1 rounded-full border border-border bg-card px-3 text-sm font-medium",
                "after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']",
              )}
            >
              <Hash className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              {t.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
