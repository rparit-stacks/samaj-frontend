import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle, MessageSquare, MessageCircle, Image, FileText, Lightbulb, Heart,
  GraduationCap, Info, User, Settings, ChevronRight, ClipboardList, LogOut, Loader2,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { userApi, type UserProfile } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { cn } from "@/lib/utils";

interface Row {
  to: string;
  icon: LucideIcon;
  label: string;
  description?: string;
  tone: string;
}

const T = {
  primary: "bg-primary/10 text-primary",
  secondary: "bg-secondary/20 text-secondary-foreground",
  accent: "bg-accent/15 text-accent",
  success: "bg-success/15 text-success",
  emergency: "bg-emergency/10 text-emergency",
  muted: "bg-muted text-muted-foreground",
};

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: "Help and safety",
    rows: [{ to: "/emergency", icon: AlertTriangle, label: "Emergency", description: "Urgent help requests", tone: T.emergency }],
  },
  {
    title: "Community",
    rows: [
      { to: "/chat", icon: MessageCircle, label: "Chat", description: "Message community members", tone: T.primary },
      { to: "/feeds", icon: MessageSquare, label: "Community Wall", description: "Posts and discussions", tone: T.primary },
      { to: "/gallery", icon: Image, label: "Photo Gallery", description: "Event photos and albums", tone: T.secondary },
      { to: "/documents", icon: FileText, label: "Documents", description: "Forms and notices", tone: T.secondary },
      { to: "/suggestions", icon: Lightbulb, label: "Suggestions", description: "Share your ideas", tone: T.secondary },
    ],
  },
  {
    title: "Opportunities",
    rows: [
      { to: "/matrimony", icon: Heart, label: "Matrimony", description: "Find suitable matches", tone: T.accent },
      { to: "/exams", icon: GraduationCap, label: "Exams & Results", description: "Competitive exams info", tone: T.accent },
      { to: "/jobs", icon: ClipboardList, label: "Jobs", description: "Open roles and opportunities", tone: T.accent },
    ],
  },
  {
    title: "Account and info",
    rows: [
      { to: "/profile", icon: User, label: "My Profile", tone: T.muted },
      { to: "/settings", icon: Settings, label: "Settings", description: "Notifications, privacy, account", tone: T.muted },
      { to: "/about", icon: Info, label: "About Samaj", tone: T.muted },
    ],
  },
];

function MoreRow({ row, first }: { row: Row; first: boolean }) {
  return (
    <Link
      to={row.to}
      className={cn(
        "press tap-target flex items-center gap-3 px-4 py-3 min-h-[60px] active:bg-muted/60",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        !first && "border-t border-border/60"
      )}
    >
      <span className={cn("h-10 w-10 shrink-0 rounded-xl flex items-center justify-center", row.tone)}>
        <row.icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-tight truncate">{row.label}</span>
        {row.description && (
          <span className="block text-sm text-muted-foreground leading-tight mt-0.5 truncate">{row.description}</span>
        )}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

export default function More() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, isAuthenticated, logout } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const { data: profile, isLoading: profileLoading } = useQuery<UserProfile>({
    queryKey: ["userProfile"],
    queryFn: userApi.getProfile,
    enabled: isAuthenticated,
  });

  const name = profile?.fullName || (user?.metadata?.name as string) || user?.email?.split("@")[0] || "";
  const email = profile?.email || user?.email || "";
  const initials = name.split(" ").filter(Boolean).map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  const avatarUrl = profile?.avatarUrl ?? null;

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      setConfirmOpen(false);
      navigate("/login");
    } catch (err) {
      toast({ title: "Could not sign out", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <AppLayout title="More">
      <div className="px-4 pt-4 pb-6 md:p-6 space-y-6 max-w-2xl mx-auto">
        {isAuthenticated && (
          <Link
            to="/profile"
            className="press-sm tap-target flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Open my profile"
          >
            {profileLoading && !name ? (
              <>
                <Skeleton className="h-14 w-14 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-48 max-w-full" />
                </div>
              </>
            ) : (
              <>
                <Avatar className="h-14 w-14 border border-border">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
                  <AvatarFallback className="bg-gradient-primary text-primary-foreground font-semibold">
                    {initials || <User className="h-6 w-6" aria-hidden="true" />}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  {name && <p className="font-semibold text-base truncate">{name}</p>}
                  {email && <p className="text-sm text-muted-foreground truncate">{email}</p>}
                  <p className="text-sm text-primary font-medium mt-0.5">View profile</p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </>
            )}
          </Link>
        )}

        {GROUPS.map((g) => (
          <section key={g.title} aria-labelledby={`more-${g.title}`} className="space-y-2">
            <h2 id={`more-${g.title}`} className="text-sm font-semibold text-muted-foreground px-1">
              {g.title}
            </h2>
            <div className="rounded-2xl border border-border/70 bg-card shadow-card overflow-hidden">
              {g.rows.map((r, i) => (
                <MoreRow key={r.to} row={r} first={i === 0} />
              ))}
            </div>
          </section>
        ))}

        {isAuthenticated && (
          <div className="pt-2">
            <Button
              variant="outline"
              size="lg"
              className="press w-full h-12 text-destructive border-destructive/30 hover:bg-destructive/5"
              onClick={() => setConfirmOpen(true)}
            >
              <LogOut className="h-5 w-5 mr-2" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        )}
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={(o) => !signingOut && setConfirmOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out of Samaj?</AlertDialogTitle>
            <AlertDialogDescription>You will need to sign in again to use your account on this device.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={signingOut}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={handleSignOut} disabled={signingOut}>
              {signingOut && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
              Sign out
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
