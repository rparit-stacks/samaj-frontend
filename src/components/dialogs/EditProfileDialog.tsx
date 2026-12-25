import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { userApi } from "@/lib/api";
import type { UserProfile } from "@/lib/api";
import { ImageUploadField } from "@/components/ImageUploadField";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";

const PHONE_RE = /^\+?\d{10,15}$/;
const cleanNumber = (v: string) => v.replace(/[\s()-]/g, "");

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
const bloodGroups = ["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function EditProfileDialog({ open, onOpenChange, profile, user, onProfileUpdated }: EditProfileDialogProps) {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [profession, setProfession] = useState("business");
  const [bio, setBio] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [saving, setSaving] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();

  const refreshProfileCaches = () => {
    void queryClient.invalidateQueries({ queryKey: ["profile"] });
    void queryClient.invalidateQueries({ queryKey: ["userProfile"] });
    void queryClient.invalidateQueries({ queryKey: ["publicProfile"] });
  };

  useEffect(() => {
    if (profile || user) {
      setName(profile?.fullName || user?.email?.split("@")[0] || "");
      setCity(profile?.city || "");
      setProfession((profile?.profession || "business").toLowerCase());
      setBio(profile?.bio || "");
      setBloodGroup(profile?.bloodGroup ?? "");
      setAvatarUrl(profile?.avatarUrl ?? null);
      setPhone(profile?.phone ?? user?.phone ?? "");
      setWhatsapp(profile?.whatsappNumber ?? "");
    }
    // Reset the form only when the dialog opens, so a background refetch never wipes what the user is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Persist a freshly uploaded photo right away so it survives even if the dialog is closed without pressing Save.
  const handleAvatarChange = async (url: string) => {
    const next = url.trim() || null;
    setAvatarUrl(next);
    if (!next) return;
    try {
      const updated = await userApi.updateProfile({ avatarUrl: next });
      refreshProfileCaches();
      onProfileUpdated?.(updated);
    } catch (err) {
      toast({
        title: "Photo not saved",
        description: err instanceof Error ? err.message : "Could not save the new photo",
        variant: "destructive",
      });
    }
  };

  const handleSubmit = async () => {
    const phoneClean = cleanNumber(phone);
    const waClean = cleanNumber(whatsapp);
    if (phoneClean && !PHONE_RE.test(phoneClean)) {
      toast({ title: "Invalid contact number", description: "Use 10 to 15 digits, optionally starting with +.", variant: "destructive" });
      return;
    }
    if (waClean && !PHONE_RE.test(waClean)) {
      toast({ title: "Invalid WhatsApp number", description: "Use 10 to 15 digits, optionally starting with +.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const prevPhone = cleanNumber(profile?.phone ?? user?.phone ?? "");
      const prevWa = cleanNumber(profile?.whatsappNumber ?? "");
      const updated = await userApi.updateProfile({
        fullName: name.trim() || "",
        city: city || null,
        profession: profession || null,
        bio: bio || null,
        // Empty string clears the photo; null would leave it unchanged on the server.
        avatarUrl: avatarUrl || "",
        // Numbers are only sent when changed so an unrelated save can never touch them.
        ...(phoneClean !== prevPhone ? { phone: phoneClean } : {}),
        ...(waClean !== prevWa ? { whatsappNumber: waClean } : {}),
        bloodGroup: bloodGroup.trim() || null,
      });
      toast({
        title: "Profile Updated",
        description: "Your profile has been updated successfully.",
      });
      refreshProfileCaches();
      void refreshUser?.();
      onProfileUpdated?.(updated);
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            Edit Profile
          </DialogTitle>
          <DialogDescription>
            Update your personal information
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6">
          <ImageUploadField
            value={avatarUrl ?? ""}
            onChange={(v) => void handleAvatarChange(v)}
            folder="profile"
            auth="user"
            variant="avatar"
            label="Profile photo"
          />

          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="edit-name">Full Name</Label>
            <Input 
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* Contact numbers & email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Contact number</Label>
              <Input
                id="edit-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +919876543210"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-whatsapp">WhatsApp number</Label>
              <Input
                id="edit-whatsapp"
                type="tel"
                inputMode="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="e.g. +919876543210"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={user?.email ?? profile?.email ?? ""}
                disabled
                placeholder="Not set"
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">Email comes from your account and cannot be changed here.</p>
            </div>
          </div>

          {/* Blood group */}
          <div className="space-y-2">
            <Label>Blood group (optional)</Label>
            <Select value={bloodGroup || "none"} onValueChange={(v) => setBloodGroup(v === "none" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                {bloodGroups.map((bg) => (
                  <SelectItem key={bg || "none"} value={bg || "none"}>
                    {bg || "—"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* City */}
          <div className="space-y-2">
            <Label htmlFor="edit-city">City</Label>
            <Input 
              id="edit-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>

          {/* Profession */}
          <div className="space-y-2">
            <Label>Profession</Label>
            <Select value={profession} onValueChange={setProfession}>
              <SelectTrigger>
                <SelectValue placeholder="Select profession" />
              </SelectTrigger>
              <SelectContent>
                {professions.map((prof) => (
                  <SelectItem key={prof} value={prof.toLowerCase()}>{prof}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Bio */}
          <div className="space-y-2">
            <Label htmlFor="edit-bio">Bio (optional)</Label>
            <Textarea 
              id="edit-bio"
              placeholder="Tell us about yourself..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
