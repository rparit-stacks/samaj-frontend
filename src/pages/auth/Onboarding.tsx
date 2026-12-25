import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Newspaper, Users, ShieldAlert, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/BrandLogo";
import { FlowButton } from "@/components/auth/flow-Button";
import { Button } from "@/components/ui/button";

const ONBOARDING_KEY = "samaj_onboarding_done";

const SLIDES = [
  {
    icon: Newspaper,
    title: "Stay connected with community news",
    body: "Read trusted updates, announcements, and stories from Suryavanshi Samaj — all in one place.",
  },
  {
    icon: Users,
    title: "Discover members & matrimony",
    body: "Browse the directory, find families nearby, and explore matrimony profiles with privacy you control.",
  },
  {
    icon: ShieldAlert,
    title: "Events & emergency support",
    body: "Never miss a gathering. When help is needed, reach your community fast with emergency alerts.",
  },
] as const;

function markDone() {
  try {
    localStorage.setItem(ONBOARDING_KEY, "1");
  } catch {
    // Storage can be blocked (private mode); onboarding will simply show again next time.
  }
}

export default function Onboarding() {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [animKey, setAnimKey] = useState(0);
  const touchX = useRef<number | null>(null);

  const slide = SLIDES[index];
  const Icon = slide.icon;
  const isLast = index === SLIDES.length - 1;

  const finish = () => {
    markDone();
    navigate("/login", { replace: true });
  };

  const goTo = (i: number) => {
    if (i === index || i < 0 || i >= SLIDES.length) return;
    setDirection(i > index ? "forward" : "back");
    setAnimKey((k) => k + 1);
    setIndex(i);
  };

  const next = () => {
    if (isLast) {
      finish();
      return;
    }
    goTo(index + 1);
  };

  const prev = () => goTo(index - 1);

  return (
    <div
      className="flex min-h-dvh flex-col bg-gradient-primary overflow-x-clip"
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        const end = e.changedTouches[0]?.clientX;
        if (start === null || end === undefined) return;
        const dx = end - start;
        if (Math.abs(dx) < 56) return;
        if (dx < 0) next();
        else prev();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") next();
        if (e.key === "ArrowLeft") prev();
      }}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col md:py-8">
        <header className="px-safe-5 pt-safe-top text-primary-foreground">
          <div className="flex min-h-[44px] items-center justify-between pt-3">
            <span className="inline-flex items-center gap-2.5">
              <BrandLogo className="h-9 w-9 ring-2 ring-primary-foreground/25" rounded="xl" />
              <span className="font-display text-lg font-semibold tracking-tight">Samaj</span>
            </span>
            {(
              <button
                type="button"
                onClick={finish}
                className="press tap-target -mr-2 inline-flex items-center justify-center rounded-xl px-3 text-sm font-semibold text-primary-foreground transition-colors active:bg-primary-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground/70"
              >
                Skip
              </button>
            )}
          </div>

          <div className="flex min-h-[200px] flex-1 items-center justify-center py-8 [@media(max-height:620px)]:min-h-[120px] [@media(max-height:620px)]:py-3">
            <div
              key={animKey}
              className={cn(
                "flex h-36 w-36 items-center justify-center rounded-full bg-primary-foreground/10 ring-1 ring-primary-foreground/20 [@media(max-height:620px)]:h-24 [@media(max-height:620px)]:w-24",
                direction === "forward" ? "auth-slide-forward" : "auth-slide-back"
              )}
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-secondary text-secondary-foreground shadow-[var(--shadow-lg)] [@media(max-height:620px)]:h-14 [@media(max-height:620px)]:w-14">
                <Icon className="h-9 w-9" strokeWidth={2} aria-hidden="true" />
              </span>
            </div>
          </div>
        </header>

        <main className="relative flex flex-col rounded-t-[28px] bg-background px-safe-5 pb-6 pt-7 shadow-[0_-10px_30px_-12px_rgb(0_0_0/0.35)] md:rounded-[28px] md:shadow-[var(--shadow-lg)]">
          <div
            key={animKey}
            aria-live="polite"
            className={cn(
              "min-h-[150px] text-center",
              direction === "forward" ? "auth-slide-forward" : "auth-slide-back"
            )}
          >
            <h1 className="font-display text-[1.65rem] font-semibold leading-tight tracking-tight text-foreground text-balance">
              {slide.title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground text-balance">
              {slide.body}
            </p>
          </div>

          <div className="flex items-center justify-center" role="group" aria-label="Onboarding steps">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Go to step ${i + 1} of ${SLIDES.length}`}
                aria-current={i === index ? "step" : undefined}
                className="tap-target inline-flex items-center justify-center focus-visible:outline-none"
              >
                <span
                  className={cn(
                    "h-2 rounded-full transition-[width,background-color] duration-300",
                    i === index ? "w-7 bg-primary" : "w-2 bg-muted-foreground/30"
                  )}
                />
              </button>
            ))}
          </div>

          <div className="mt-4 flex gap-3 pb-safe-bottom">
            {index > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={prev}
                className="press h-[52px] flex-1 rounded-xl text-base font-semibold"
              >
                Back
              </Button>
            ) : null}
            <FlowButton
              type="button"
              onClick={next}
              className={cn("gap-1.5", index > 0 ? "flex-[1.6] w-auto" : "")}
            >
              {isLast ? "Get started" : "Continue"}
              {!isLast && <ChevronRight className="!size-5" aria-hidden="true" />}
            </FlowButton>
          </div>
        </main>
      </div>
    </div>
  );
}
