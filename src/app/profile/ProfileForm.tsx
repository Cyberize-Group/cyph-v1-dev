"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, User } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { AppRole } from "@/utils/app-role";
import { SUPPORT_EMAIL } from "@/lib/support";
import { NO_DISPLAY_NAME } from "@/components/global/identity";

interface Props {
  user: SupabaseUser;
  /** Canonical platform role from `user_roles` (fetched server-side in the page). */
  role: AppRole;
  /**
   * Manual QA 19 Nov 2026 (R5/R7): the person's role on their pharmacies (tenant_stores capability): Owner if they own an
   * account, else Store admin, else Member. The platform role says 'member' for every customer, so it never shows Owner.
   */
  accountRole?: "Owner" | "Store admin" | "Member" | null;
  /** The name on the person's own profile row (what other people see). Null when it could not be read or none is saved. */
  profileName?: string | null;
}

// false on the server and while hydrating, true once React owns the page (no effect, no extra render).
const noSubscribe = () => () => {};
const useHydrated = () => useSyncExternalStore(noSubscribe, () => true, () => false);

const ProfileForm = ({ user, role, accountRole = null, profileName = null }: Props) => {
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  // F-Q4-001: a password typed before the page finished loading never reached this state, and the next re-render (e.g.
  // Show password) wiped it. Adopt what the fields hold once React owns them; Update stays disabled until then, so an
  // early click cannot become a native form submission.
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const hydrated = useHydrated();
  useEffect(() => {
    if (passwordRef.current?.value) setPassword(passwordRef.current.value);
    if (confirmRef.current?.value) setConfirmPassword(confirmRef.current.value);
  }, []);

  // Customer feedback (CF-06, Director ruling D-5): the saved name, or an honest generic label. A name is never made up
  // from the email address. The person can save their own name below; it goes to their own profile and nowhere else.
  // Two places hold the name (RB-5b): the profile row (people lists, audit log, invitation email) and a copy on the sign-in
  // record (this app's header and Account & Billing's header). The profile row is the one that counts. If the copy is
  // behind, the person is told and Save name writes both again; nothing is guessed and neither value is hidden.
  const headerName: string = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : "";
  const savedName: string = profileName ?? headerName;
  const [name, setName] = useState(savedName);
  const [shownName, setShownName] = useState(savedName);
  const [headerBehind, setHeaderBehind] = useState(profileName !== null && profileName !== "" && profileName !== headerName);
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (nameRef.current && nameRef.current.value !== savedName) setName(nameRef.current.value); }, [savedName]);
  const displayName: string = shownName || NO_DISPLAY_NAME;

  const handleNameSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameBusy) return;
    const wanted = name.replace(/\s+/g, " ").trim();
    if (wanted.length < 1 || wanted.length > 80) { setNameError("Enter your name (up to 80 characters)."); return; }
    setNameBusy(true); setNameError(null);
    let res: Response | null = null; let json: { data?: { name?: string; headerUpdated?: boolean }; error?: { message?: string } } = {};
    try {
      res = await fetch("/api/profile/name", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: wanted }) });
      json = await res.json().catch(() => ({}));
    } catch { /* reported below */ }
    setNameBusy(false);
    if (!res || !res.ok || !json.data?.name) { setNameError(json.error?.message ?? "Your name could not be saved. Check your connection and try again."); return; }
    setName(json.data.name); setShownName(json.data.name);
    // The profile row is saved. The header copy is a second write; when it fails the person is told, and Save stays
    // available so pressing it again retries both (the route is safe to repeat).
    setHeaderBehind(json.data.headerUpdated === false);
    toast({ title: json.data.headerUpdated === false ? "Your name was saved. The header could not be updated yet." : "Your name was saved" });
    router.refresh();   // the header reads the name on the server
  };

  const initials = (shownName || user.email || "")
    .split(" ")
    .map((word: string) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  // Role-aware badge + avatar accent (deterministic — no raw role string in UI).
  const isPrivileged = role === AppRole.ADMIN || role === AppRole.SUPERADMIN || accountRole === "Owner" || accountRole === "Store admin";
  const roleLabel =
    role === AppRole.SUPERADMIN ? "Superadmin" : accountRole ?? (role === AppRole.ADMIN ? "Admin" : "Member");
  // ABM007_FINAL P-04 / AC-B09: roles are neutral and told apart by the word; status colors never carry a role.
  void isPrivileged;
  const accent = { bg: "bg-accent", text: "text-heading", border: "border-heading" };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (password.length < 8) {
      setValidationError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setValidationError("Passwords do not match.");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast({
        title: "Error updating password",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({ title: "Password updated successfully" });
      setPassword("");
      setConfirmPassword("");
      setValidationError(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Avatar + identity card */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-6">
            {/* Placeholder avatar */}
            <div
              className={`flex-shrink-0 w-20 h-20 rounded-full flex items-center justify-center border-2 ${accent.bg} ${accent.border}`}
            >
              {initials ? (
                <span className={`text-2xl font-bold ${accent.text}`}>{initials}</span>
              ) : (
                <User className={`w-8 h-8 ${accent.text}`} />
              )}
            </div>

            <div className="space-y-1">
              <p className="text-xl font-bold text-heading">{displayName}</p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
              <span
                className="pb-role"
              >
                {roleLabel}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Account info */}
      <Card>
        <CardHeader>
          <CardTitle>Account Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleNameSave} noValidate data-testid="name-form">
            <Label htmlFor="your-name" className="text-[13px] font-medium text-muted-foreground">
              Your name
            </Label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                id="your-name"
                ref={nameRef}
                value={name}
                onChange={(e) => { setName(e.target.value); if (nameError) setNameError(null); }}
                maxLength={80}
                autoComplete="name"
                aria-invalid={nameError ? true : undefined}
                aria-describedby={nameError ? "your-name-help your-name-err" : "your-name-help"}
              />
              <Button type="submit" variant="outline" disabled={nameBusy || !hydrated || (!headerBehind && name.replace(/\s+/g, " ").trim() === shownName)} aria-busy={nameBusy}>
                {nameBusy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />Saving…</> : "Save name"}
              </Button>
            </div>
            <p id="your-name-help" className="mt-1 text-sm text-muted-foreground">
              Shown to the people you work with in {""}Pharmacy Books, in place of your email address where a name fits.
            </p>
            {headerBehind ? (
              <p className="mt-1 text-sm text-foreground" role="status" data-testid="name-header-behind">
                Your name is saved and other people see it. The header at the top of the page still shows the earlier one. Press Save name to update it.
              </p>
            ) : null}
            {nameError ? <p id="your-name-err" role="alert" className="mt-1 text-sm font-semibold text-destructive">{nameError}</p> : null}
          </form>
          <div>
            <Label className="text-[13px] font-medium text-muted-foreground">
              Email
            </Label>
            <Input
              className="mt-2 cursor-not-allowed bg-disabled"
              value={user.email ?? "—"}
              disabled
            />
            <p className="text-sm text-muted-foreground mt-1">
              Email changes aren&apos;t self-service yet. To change your email, contact support at{" "}
              <a className="pb-link font-semibold" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Password update */}
      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordUpdate} className="space-y-4">
            <div>
              <Label className="text-[13px] font-medium text-muted-foreground">
                New Password
              </Label>
              <PasswordInput
                ref={passwordRef}
                className="mt-2"
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-[13px] font-medium text-muted-foreground">
                Confirm New Password
              </Label>
              <PasswordInput
                ref={confirmRef}
                className="mt-2"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              {validationError && (
                <p className="text-sm font-semibold text-destructive mt-1">{validationError}</p>
              )}
            </div>
            <Button type="submit" disabled={loading || !hydrated} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProfileForm;
