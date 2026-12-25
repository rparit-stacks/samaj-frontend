import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle, Briefcase, Calendar, Image, Megaphone, Newspaper, Smartphone, Mail, Trophy, UserPlus, Users,
} from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import { useToast } from "@/hooks/use-toast";
import { notificationApi, type NotificationPreferences } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { SettingsRowsSkeleton, SettingsSection, SwitchRow } from "@/components/settings/SettingsParts";

const PREFS_KEY = ["notifications", "preferences"];

const NOTIFICATION_TYPES = [
  { key: "CONTACT_REQUEST", label: "Contact requests", desc: "When someone wants to connect", icon: UserPlus },
  { key: "COMMUNITY", label: "Community posts", desc: "New posts from community members", icon: Users },
  { key: "EVENT", label: "Events", desc: "New events created by members", icon: Calendar },
  { key: "NEWS", label: "News and articles", desc: "Published news articles", icon: Newspaper },
  { key: "ALERT", label: "Emergency alerts", desc: "High-priority emergency alerts", icon: AlertTriangle },
  { key: "INFO", label: "Gallery and documents", desc: "New gallery albums and documents", icon: Image },
  { key: "SYSTEM", label: "System messages", desc: "Admin announcements", icon: Megaphone },
  { key: "JOB", label: "Jobs", desc: "New job postings", icon: Briefcase },
  { key: "ACHIEVEMENT", label: "Achievements", desc: "Community milestone updates", icon: Trophy },
] as const;

export function NotificationPreferencesPanel() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  const prefsQ = useQuery({ queryKey: PREFS_KEY, queryFn: notificationApi.getPreferences });
  const prefs = prefsQ.data;

  const mutation = useMutation({
    mutationFn: (body: NotificationPreferences) => notificationApi.updatePreferences(body),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: PREFS_KEY });
      const previous = queryClient.getQueryData<NotificationPreferences>(PREFS_KEY);
      queryClient.setQueryData(PREFS_KEY, body);
      return { previous };
    },
    onSuccess: (updated) => queryClient.setQueryData(PREFS_KEY, updated),
    onError: (err, _b, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(PREFS_KEY, ctx.previous);
      toast({ title: "Could not save", description: friendlyErrorText(err), variant: "destructive" });
    },
    onSettled: () => setPendingKey(null),
  });

  if (prefsQ.isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <SettingsSection title="Delivery"><SettingsRowsSkeleton rows={2} /></SettingsSection>
        <SettingsSection title="Types"><SettingsRowsSkeleton rows={5} /></SettingsSection>
      </div>
    );
  }
  if (prefsQ.isError || !prefs) {
    return <ErrorState error={prefsQ.error} onRetry={() => prefsQ.refetch()} retrying={prefsQ.isRefetching} />;
  }

  const inApp = prefs.inAppEnabled ?? true;
  const toggleGlobal = (field: "emailEnabled" | "inAppEnabled", value: boolean) => {
    setPendingKey(field);
    mutation.mutate({ ...prefs, [field]: value });
  };
  const toggleType = (typeKey: string, enabled: boolean) => {
    const current = new Set(prefs.disabledTypes ?? []);
    if (enabled) current.delete(typeKey); else current.add(typeKey);
    setPendingKey(typeKey);
    mutation.mutate({ ...prefs, disabledTypes: Array.from(current) });
  };

  return (
    <div className="space-y-6">
      <SettingsSection title="Delivery" description="Choose how you hear from us">
        <SwitchRow icon={Smartphone} label="In-app notifications" hint="Show notifications inside the app"
          checked={inApp} pending={pendingKey === "inAppEnabled"} onChange={(v) => toggleGlobal("inAppEnabled", v)} />
        <SwitchRow icon={Mail} label="Email notifications" hint="Receive email digests and alerts"
          checked={prefs.emailEnabled ?? true} pending={pendingKey === "emailEnabled"} onChange={(v) => toggleGlobal("emailEnabled", v)} />
      </SettingsSection>

      <SettingsSection title="Notification types" description="Turn off types you do not want to receive">
        {NOTIFICATION_TYPES.map(({ key, label, desc, icon }) => (
          <SwitchRow key={key} icon={icon} label={label} hint={desc}
            checked={!(prefs.disabledTypes?.includes(key) ?? false)}
            pending={pendingKey === key} disabled={!inApp}
            onChange={(v) => toggleType(key, v)} />
        ))}
      </SettingsSection>
    </div>
  );
}
