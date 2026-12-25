import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Bell, Lock, Trash2, HelpCircle, MessageSquare, Smartphone, Mail, Shield,
  Calendar, Users, AlertCircle, Eye, Phone, Droplets, Heart, FileText, ScrollText,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ErrorState } from "@/components/ui/error-state";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  authApi, notificationApi, userApi,
  type NotificationPreferences, type PrivacySettings, type ProfileVisibility, type ServicePrivacyOverrides,
} from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { LEGAL } from "@/lib/legalConfig";
import { cn } from "@/lib/utils";
import {
  ChangePasswordDialog, DeleteAccountDialog, IconTile, LinkRow, SettingsRowsSkeleton, SettingsSection, SwitchRow,
} from "@/components/settings/SettingsParts";

const SERVICE_LABELS: Record<keyof ServicePrivacyOverrides, string> = {
  showName: "Show my name",
  showEmail: "Show my email",
  showPhone: "Show my phone",
  showFamily: "Show family members",
  showLocation: "Show my location",
  showOnProfile: "Show on my profile",
};

const SERVICES = [
  { key: "events", title: "Events", icon: Calendar, hint: "When you appear as an event organiser" },
  { key: "community", title: "Community wall", icon: Users, hint: "When you appear as a post author" },
  { key: "emergency", title: "Emergency", icon: AlertCircle, hint: "When you appear as an emergency creator" },
] as const;

const VISIBILITY: { value: ProfileVisibility; title: string; hint: string }[] = [
  { value: "PUBLIC", title: "Everyone", hint: "Anyone can see your profile" },
  { value: "MEMBERS_ONLY", title: "Members only", hint: "Only signed-in Samaj members" },
  { value: "PRIVATE", title: "Private", hint: "Only you" },
];

export default function Settings() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [pwOpen, setPwOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const prefsQ = useQuery({ queryKey: ["notificationPreferences"], queryFn: notificationApi.getPreferences });
  const privacyQ = useQuery({ queryKey: ["privacy"], queryFn: userApi.getPrivacy });
  const prefs = prefsQ.data;
  const privacy = privacyQ.data;

  // Honour #privacy / #account / #notifications once content is in place.
  useEffect(() => {
    const id = location.hash.replace("#", "").toLowerCase();
    if (!id) return;
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => window.clearTimeout(t);
  }, [location.hash, prefsQ.isLoading, privacyQ.isLoading]);

  const updatePrivacy = useMutation({
    mutationFn: userApi.updatePrivacy,
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: ["privacy"] });
      const previous = queryClient.getQueryData<PrivacySettings>(["privacy"]);
      if (previous) queryClient.setQueryData(["privacy"], { ...previous, ...body });
      return { previous };
    },
    onSuccess: () => toast({ title: "Saved", description: "Your privacy settings are updated." }),
    onError: (err, _b, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["privacy"], ctx.previous);
      toast({ title: "Could not save", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: () => {
      setPendingKey(null);
      queryClient.invalidateQueries({ queryKey: ["privacy"] });
    },
  });

  const updatePrefs = useMutation({
    mutationFn: notificationApi.updatePreferences,
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: ["notificationPreferences"] });
      const previous = queryClient.getQueryData<NotificationPreferences>(["notificationPreferences"]);
      queryClient.setQueryData(["notificationPreferences"], { ...previous, ...body });
      return { previous };
    },
    onSuccess: () => toast({ title: "Saved", description: "Notification preferences updated." }),
    onError: (err, _b, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["notificationPreferences"], ctx.previous);
      toast({ title: "Could not save", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: () => {
      setPendingKey(null);
      queryClient.invalidateQueries({ queryKey: ["notificationPreferences"] });
    },
  });

  const setPref = (key: "inAppEnabled" | "emailEnabled" | "securityEmailEnabled", value: boolean) => {
    setPendingKey(key);
    updatePrefs.mutate({
      emailEnabled: prefs?.emailEnabled ?? true,
      inAppEnabled: prefs?.inAppEnabled ?? true,
      securityEmailEnabled: prefs?.securityEmailEnabled ?? true,
      ...(prefs?.disabledTypes ? { disabledTypes: prefs.disabledTypes } : {}),
      [key]: value,
    });
  };

  const setPrivacy = (key: string, patch: Partial<PrivacySettings>) => {
    setPendingKey(key);
    updatePrivacy.mutate({ ...privacy, ...patch });
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await authApi.deleteAccount();
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("accessTokenExpiresAt");
      toast({ title: "Account deleted", description: "Your account has been permanently deleted." });
      navigate("/login");
    } catch (err) {
      toast({ title: "Could not delete account", description: friendlyErrorText(err), variant: "destructive" });
      setDeleting(false);
    }
  };

  const visibility = privacy?.profileVisibility ?? "MEMBERS_ONLY";

  return (
    <AppLayout title="Settings">
      <div className="px-4 pt-4 pb-6 md:p-6 space-y-6 max-w-2xl mx-auto">
        <div>
          <h1 className="text-xl md:text-2xl font-bold">Settings</h1>
          <p className="text-sm text-muted-foreground">Changes save automatically.</p>
        </div>

        <SettingsSection id="account" title="Account">
          <LinkRow icon={Lock} label="Change password" hint="Keep your account secure" onClick={() => setPwOpen(true)} />
        </SettingsSection>

        <SettingsSection id="notifications" title="Notifications" description="Choose how you hear from us">
          {prefsQ.isLoading ? (
            <SettingsRowsSkeleton />
          ) : prefsQ.isError ? (
            <div className="p-3">
              <ErrorState compact error={prefsQ.error} onRetry={() => prefsQ.refetch()} retrying={prefsQ.isRefetching} />
            </div>
          ) : (
            <>
              <SwitchRow icon={Smartphone} label="In-app notifications" hint="Show alerts inside the app"
                checked={prefs?.inAppEnabled ?? true} pending={pendingKey === "inAppEnabled"}
                onChange={(v) => setPref("inAppEnabled", v)} />
              <SwitchRow icon={Mail} label="Email notifications" hint="Receive updates by email"
                checked={prefs?.emailEnabled ?? true} pending={pendingKey === "emailEnabled"}
                onChange={(v) => setPref("emailEnabled", v)} />
              <SwitchRow icon={Shield} label="Security emails" hint="Important account and sign-in emails"
                checked={prefs?.securityEmailEnabled ?? true} pending={pendingKey === "securityEmailEnabled"}
                onChange={(v) => setPref("securityEmailEnabled", v)} />
            </>
          )}
        </SettingsSection>

        <SettingsSection id="privacy" title="Privacy" description="What others see when they view your profile">
          {privacyQ.isLoading ? (
            <SettingsRowsSkeleton rows={4} />
          ) : privacyQ.isError ? (
            <div className="p-3">
              <ErrorState compact error={privacyQ.error} onRetry={() => privacyQ.refetch()} retrying={privacyQ.isRefetching} />
            </div>
          ) : (
            <>
              <div className="px-4 py-3 space-y-3">
                <div className="flex items-center gap-3">
                  <IconTile icon={Eye} />
                  <p className="font-medium" id="vis-label">Who can see your profile</p>
                </div>
                <div role="radiogroup" aria-labelledby="vis-label" className="grid gap-2">
                  {VISIBILITY.map((o) => {
                    const on = visibility === o.value;
                    return (
                      <button
                        key={o.value} type="button" role="radio" aria-checked={on}
                        disabled={updatePrivacy.isPending}
                        onClick={() => !on && setPrivacy("vis", { profileVisibility: o.value })}
                        className={cn(
                          "press tap-target flex items-center gap-3 rounded-xl border-[1.5px] px-3 py-3 text-left min-h-[56px] transition-colors",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          on ? "border-primary bg-primary/5" : "border-border bg-card"
                        )}
                      >
                        <span className={cn("h-5 w-5 shrink-0 rounded-full border-2 flex items-center justify-center", on ? "border-primary" : "border-muted-foreground/50")}>
                          {on && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium leading-tight">{o.title}</span>
                          <span className="block text-sm text-muted-foreground leading-tight mt-0.5">{o.hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <SwitchRow icon={Mail} label="Show email" hint="On your profile"
                checked={privacy?.showEmail ?? true} pending={pendingKey === "showEmail"}
                onChange={(v) => setPrivacy("showEmail", { showEmail: v })} />
              <SwitchRow icon={Phone} label="Show phone" hint="On your profile"
                checked={privacy?.showPhone ?? true} pending={pendingKey === "showPhone"}
                onChange={(v) => setPrivacy("showPhone", { showPhone: v })} />
              <SwitchRow icon={Droplets} label="Show blood group" hint="On your profile"
                checked={privacy?.showBloodGroup ?? true} pending={pendingKey === "showBloodGroup"}
                onChange={(v) => setPrivacy("showBloodGroup", { showBloodGroup: v })} />
              <SwitchRow icon={Heart} label="Show family members" hint="On your profile"
                checked={privacy?.showFamilyMembers ?? true} pending={pendingKey === "showFamilyMembers"}
                onChange={(v) => setPrivacy("showFamilyMembers", { showFamilyMembers: v })} />
            </>
          )}
        </SettingsSection>

        {!privacyQ.isLoading && !privacyQ.isError &&
          SERVICES.map((svc) => {
            const keys: (keyof ServicePrivacyOverrides)[] =
              svc.key === "community"
                ? ["showOnProfile", "showName", "showEmail", "showPhone", "showFamily", "showLocation"]
                : ["showOnProfile", "showName", "showEmail", "showPhone", "showFamily"];
            const overrides = privacy?.servicePrivacy?.[svc.key] ?? {};
            return (
              <SettingsSection key={svc.key} title={`Privacy in ${svc.title}`} description={svc.hint}>
                {keys.map((k) => (
                  <SwitchRow
                    key={k}
                    icon={k === "showOnProfile" ? svc.icon : undefined}
                    label={SERVICE_LABELS[k]}
                    checked={overrides[k] ?? true}
                    pending={pendingKey === `${svc.key}.${k}`}
                    onChange={(v) =>
                      setPrivacy(`${svc.key}.${k}`, {
                        servicePrivacy: { ...(privacy?.servicePrivacy ?? {}), [svc.key]: { ...overrides, [k]: v } },
                      })
                    }
                  />
                ))}
              </SettingsSection>
            );
          })}

        <SettingsSection id="support" title="Support and legal">
          <LinkRow icon={HelpCircle} label="Help Center" to="/help" />
          <LinkRow icon={MessageSquare} label="Contact support" hint="Opens your email app" href={`mailto:${LEGAL.support.email}`} />
          <LinkRow icon={FileText} label="Privacy Policy" to="/privacy" />
          <LinkRow icon={ScrollText} label="Terms of Service" to="/terms" />
          <LinkRow icon={Shield} label="Child Safety Standards" to="/child-safety" />
        </SettingsSection>

        <SettingsSection id="danger" title="Danger zone" description="These actions cannot be undone" danger>
          <div className="p-4 space-y-3">
            <div>
              <Label className="text-base font-medium">Delete account</Label>
              <p className="text-sm text-muted-foreground mt-0.5">
                Permanently removes your account and personal data.
              </p>
            </div>
            <Button variant="destructive" className="press w-full h-12" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-5 w-5 mr-2" aria-hidden="true" />
              Delete my account
            </Button>
          </div>
        </SettingsSection>
      </div>

      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
      <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} onConfirm={handleDeleteAccount} deleting={deleting} />
    </AppLayout>
  );
}
