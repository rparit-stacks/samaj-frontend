import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Calendar, Home, LayoutGrid, Newspaper, Search, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const AREAS = [
  { to: "/", label: "Home", icon: Home, tone: "bg-primary/10 text-primary" },
  { to: "/services", label: "Services", icon: LayoutGrid, tone: "bg-accent/10 text-accent" },
  { to: "/news", label: "News", icon: Newspaper, tone: "bg-secondary/20 text-secondary-foreground" },
  { to: "/events", label: "Events", icon: Calendar, tone: "bg-primary/10 text-primary" },
] as const;

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate("/"));

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 pb-safe-bottom pt-safe-top">
      <div className="w-full max-w-md py-10 text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 text-primary shadow-card">
          <SearchX className="h-10 w-10" aria-hidden="true" />
        </span>
        <p className="mt-6 text-sm font-semibold text-muted-foreground">Error 404</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Page not found</h1>
        <p className="mx-auto mt-3 max-w-sm text-base leading-relaxed text-muted-foreground">
          The page you are looking for does not exist or has moved. Try searching, or head to one of the main areas.
        </p>

        <div className="mt-8 grid gap-3">
          <Button asChild size="lg" className="press h-12 gap-2 text-base">
            <Link to="/"><Home className="h-5 w-5" aria-hidden="true" />Go to home</Link>
          </Button>
          <div className="grid grid-cols-2 gap-3">
            <Button asChild variant="outline" size="lg" className="press h-12 gap-2 text-base">
              <Link to="/search"><Search className="h-5 w-5" aria-hidden="true" />Search</Link>
            </Button>
            <Button variant="outline" size="lg" onClick={goBack} className="press h-12 gap-2 text-base">
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />Go back
            </Button>
          </div>
        </div>

        <nav aria-label="Main areas" className="mt-10 text-left">
          <h2 className="px-1 text-base font-semibold">Main areas</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {AREAS.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className="press-sm tap-target flex min-h-[64px] items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", a.tone)}>
                  <a.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-base font-medium">{a.label}</span>
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </main>
  );
};

export default NotFound;
