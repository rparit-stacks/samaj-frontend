import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Loader2, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { userApi } from "@/lib/api";
import type { UserProfile } from "@/lib/api";
import { friendlyErrorText } from "@/lib/errors";
import { ImageUploadField } from "@/components/ImageUploadField";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const PHONE_RE = /^\+?\d{10,15}$/;
const PHONE_RULE = "Enter 10 to 15 digits, optionally starting with + (for example +919876543210).";
const cleanNumber = (v: string) => v.replace(/[\s()-]/g, "");
const BIO_MAX = 500;

interface UserInfo {
  email?: string | null;
  phone?: string | null;
}

interface EditProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile?: UserProfile | null;
  user?: UserInfo | null;
  onProfileUpdated?: (updated?: UserProfile) => void;
}

const professions = ["Business", "Doctor", "Engineer", "Teacher", "Government", "Lawyer", "CA/CS", "Other"];
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const NONE = "__none__";

type Errors = Partial<Record<"name" | "phone" | "whatsapp", string>>;

function SectionTitle({ children }: { children: string }) {
  return <h3 className="border-b border-border pb-2 text-sm font-semibold text-foreground">{children}</h3>;
}

export function EditProfileDialog({ open, onOpenChange, profile, user, onProfileUpdated }: EditProfileDialogProps) {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [profession, setProfession] = useState("");
  const [bio, setBio] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [saving, setSaving] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();

  const refreshProfileCaches = () => {
    void queryClient.invalidateQueries({ queryKey: ["profile"] });
    void queryClient.invalidateQueries({ queryKey: ["userProfile"] });
    void queryClient.invalidateQueries({ queryKey: ["publicProfile"] });
  };

  useEffect(() => {
    if (open && (profile || user)) {
      setName(profile?.fullName || user?.email?.split("@")[0] || "");
      setCity(profile?.city || "");
      setProfession((profile?.profession || "").toLowerCase());
      setBio(profile?.bio || "");
      setBloodGroup(profile?.bloodGroup ?? "");
      setAvatarUrl(profile?.avatarUrl ?? null);
      setPhone(profile?.phone ?? user?.phone ?? "");
      setWhatsapp(profile?.whatsappNumber ?? "");
      setErrors({});
      setDirty(false);
      setConfirmDiscard(false);
    }
    // Reset the form only when the dialog opens, so a background refetch never wipes what the user is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const edit = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setDirty(true);
  };

  const validatePhone = (value: string, label: string): string | undefined => {
    const clean = cleanNumber(value);
    if (clean && !PHONE_RE.test(clean)) return `${label} looks wrong. ${PHONE_RULE}`;
    return undefined;
  };

  // Persist a freshly uploaded photo right away so it survives even if the dialog is closed without pressing Save.
  const handleAvatarChange = async (url: string) => {
    const next = url.trim() || null;
    setAvatarUrl(next);
    try {
      // Empty string clears the photo; null would leave it unchanged on the server.
      const updated = await userApi.updateProfile({ avatarUrl: next ?? "" });
      refreshProfileCaches();
      onProfileUpdated?.(updated);
    } catch (err) {
      toast({ title: "Photo not saved", description: friendlyErrorText(err), variant: "destructive" });
    }
  };

  const requestClose = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (saving) return;
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onOpenChange(false);
  };

  const handleSubmit = async () => {
    const next: Errors = {
      name: name.trim() ? undefined : "Please enter your name.",
      phone: validatePhone(phone, "Contact number"),
      whatsapp: validatePhone(whatsapp, "WhatsApp number"),
    };
    if (next.name || next.phone || next.whatsapp) {
      setErrors(next);
      setConfirmDiscard(false);
      toast({ title: "Please fix the highlighted fields", variant: "destructive" });
      return;
    }
    setErrors({});
    const phoneClean = cleanNumber(phone);
    const waClean = cleanNumber(whatsapp);
    setSaving(true);
    try {
      const prevPhone = cleanNumber(profile?.phone ?? user?.phone ?? "");
      const prevWa = cleanNumber(profile?.whatsappNumber ?? "");
      const updated = await userApi.updateProfile({
        fullName: name.trim(),
        city: city.trim() || null,
        profession: profession || null,
        bio: bio.trim() || null,
        // Empty string clears the photo; null would leave it unchanged on the server.
        avatarUrl: avatarUrl || "",
        // Numbers are only sent when changed so an unrelated save can never touch them.
        ...(phoneClean !== prevPhone ? { phone: phoneClean } : {}),
        ...(waClean !== prevWa ? { whatsappNumber: waClean } : {}),
        bloodGroup: bloodGroup.trim() || null,
      });
      toast({ title: "Profile updated", description: "Your changes have been saved." });
      refreshProfileCaches();
      void refreshUser?.();
      onProfileUpdated?.(updated);
      setDirty(false);
      onOpenChange(false);
    } catch (err) {
      toast({ title: "Could not save your profile", description: friendlyErrorText(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const professionOptions =
    profession && !professions.some((p) => p.toLowerCase() === profession) ? [...professions, profession] : professions;

  return (
    <Dialog open={open} onOpenChange={requestClose}>
      <DialogContent className="sm:max-w-lg">
        {confirmDiscard ? (
          <>
            <DialogHeader>
              <DialogTitle>Discard your changes?</DialogTitle>
              <DialogDescription>You have edits that are not saved yet. If you leave now they will be lost.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" className="h-12" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </Button>
              <Button variant="destructive" className="h-12" onClick={() => onOpenChange(false)}>
                Discard
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Edit profile
              </DialogTitle>
              <DialogDescription>Update how other members see you.</DialogDescription>
            </DialogHeader>

            <div className="space-y-6">
              <section className="space-y-4">
                <SectionTitle>Basic info</SectionTitle>
                <ImageUploadField
                  value={avatarUrl ?? ""}
                  onChange={(v) => void handleAvatarChange(v)}
                  folder="profile"
                  auth="user"
                  variant="avatar"
                  label="Profile photo"
                />
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="edit-name">Full name</Label>
                    <Input
                      id="edit-name"
                      value={name}
                      autoComplete="name"
                      aria-invalid={!!errors.name}
                      onChange={(e) => {
                        edit(setName)(e.target.value);
                        if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                      }}
                    />
                    {errors.name && (
                      <p role="alert" className="text-sm text-destructive">
                        {errors.name}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-city">City (optional)</Label>
                    <Input id="edit-city" value={city} placeholder="e.g. Pune" onChange={(e) => edit(setCity)(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-profession">Profession (optional)</Label>
                    <Select value={profession || NONE} onValueChange={(v) => edit(setProfession)(v === NONE ? "" : v)}>
                      <SelectTrigger id="edit-profession">
                        <SelectValue placeholder="Select profession" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>Not set</SelectItem>
                        {professionOptions.map((prof) => (
                          <SelectItem key={prof} value={prof.toLowerCase()}>
                            {prof}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label id="edit-blood-label">Blood group (optional)</Label>
                    <div role="radiogroup" aria-labelledby="edit-blood-label" className="grid grid-cols-4 gap-2">
                      {bloodGroups.map((bg) => {
                        const active = bloodGroup === bg;
                        return (
                          <button
                            key={bg}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => edit(setBloodGroup)(active ? "" : bg)}
                            className={cn(
                              "press h-12 rounded-xl border-[1.5px] text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground",
                            )}
                          >
                            {bg}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-sm text-muted-foreground">Tap again to clear.</p>
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <SectionTitle>Contact</SectionTitle>
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="edit-phone">Contact number (optional)</Label>
                    <Input
                      id="edit-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      aria-invalid={!!errors.phone}
                      aria-describedby="edit-phone-help"
                      placeholder="e.g. +919876543210"
                      onChange={(e) => {
                        edit(setPhone)(e.target.value);
                        if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                      }}
                      onBlur={() => setErrors((p) => ({ ...p, phone: validatePhone(phone, "Contact number") }))}
                    />
                    {errors.phone ? (
                      <p id="edit-phone-help" role="alert" className="text-sm text-destructive">
                        {errors.phone}
                      </p>
                    ) : (
                      <p id="edit-phone-help" className="text-sm text-muted-foreground">
                        {PHONE_RULE}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-whatsapp">WhatsApp number (optional)</Label>
                    <Input
                      id="edit-whatsapp"
                      type="tel"
                      inputMode="tel"
                      value={whatsapp}
                      aria-invalid={!!errors.whatsapp}
                      placeholder="e.g. +919876543210"
                      onChange={(e) => {
                        edit(setWhatsapp)(e.target.value);
                        if (errors.whatsapp) setErrors((p) => ({ ...p, whatsapp: undefined }));
                      }}
                      onBlur={() => setErrors((p) => ({ ...p, whatsapp: validatePhone(whatsapp, "WhatsApp number") }))}
                    />
                    {errors.whatsapp && (
                      <p role="alert" className="text-sm text-destructive">
                        {errors.whatsapp}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-email">Email</Label>
                    <Input
                      id="edit-email"
                      type="email"
                      value={user?.email ?? profile?.email ?? ""}
                      disabled
                      placeholder="Not set"
                      aria-describedby="edit-email-help"
                    />
                    <p id="edit-email-help" className="text-sm text-muted-foreground">
                      Email comes from your account and cannot be changed here.
                    </p>
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <SectionTitle>About</SectionTitle>
                <div className="space-y-2">
                  <Label htmlFor="edit-bio">Bio (optional)</Label>
                  <Textarea
                    id="edit-bio"
                    placeholder="e.g. Teacher from Pune, love organising community events"
                    value={bio}
                    maxLength={BIO_MAX}
                    onChange={(e) => edit(setBio)(e.target.value)}
                    rows={4}
                  />
                  <p className="text-right text-sm text-muted-foreground tabular-nums">
                    {bio.length}/{BIO_MAX}
                  </p>
                </div>
              </section>
            </div>

            <DialogFooter>
              <Button variant="outline" className="h-12" onClick={() => requestClose(false)} disabled={saving}>
                Cancel
              </Button>
              <Button className="h-12" onClick={() => void handleSubmit()} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
