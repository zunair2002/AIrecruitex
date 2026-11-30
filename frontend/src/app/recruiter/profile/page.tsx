"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { apiRequest, toErrorMessage } from "@/lib/api";
import { AVATAR_ACCEPT_ATTRIBUTE } from "@/lib/authApi";

import { UserRound, ScanSearch } from "lucide-react";
import { Card, InlineError, InlineSuccess, PageHeader } from "@/components/ui/Feedback";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { checkboxClass, helpTextClass, inputClass, labelClass } from "@/components/ui/controls";
import { PortalPage } from "@/components/dashboard/primitives";

const fields = [
  ["name", "Full name", 160], ["companyName", "Company name", 160],
  ["phoneNumber", "Phone number", 32], ["companyLocation", "Company location", 200],
] as const;

export default function HrProfilePage() {
  const { user, token, refresh } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<Partial<Record<typeof fields[number][0], string>>>({});
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  if (!user) return null;
  const incomplete = !user.companyName || !user.companyLocation || !user.phoneNumber;
  const value = (key: typeof fields[number][0]) => draft[key] ?? user[key] ?? "";
  const name = value("name");
  const photoUrl = remove ? null : preview || user.avatarUrl;
  const strength = (fields.filter(([key]) => value(key).trim()).length + Number(Boolean(photoUrl))) * 20;
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const photo = data.get("avatar");
    if (photo instanceof File && !photo.size) data.delete("avatar");
    setBusy(true);
    setMessage("");
    try {
      await apiRequest("/api/auth/hr-profile", { token, method: "PATCH", formData: data });
      await refresh();
      setPreview(""); setRemove(false); if (fileRef.current) fileRef.current.value = "";
      if (incomplete) router.replace("/recruiter/dashboard");
      else setMessage("Profile saved.");
    } catch (error) {
      setMessage(toErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return <PortalPage>
    <PageHeader title="My profile" description="Manage your profile photo, company details and contact information." icon={<UserRound />} />
    <div className="grid grid-cols-1 gap-4 lg:gap-6 xl:grid-cols-3">
      <Card title="Profile details" description="Your recruiter and company information." className="xl:col-span-2">
        <form onSubmit={save} className="space-y-6">
          {incomplete && <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4">
            <ScanSearch aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div><p className="text-sm font-semibold text-ink">Complete your profile to continue</p>
              <p className="mt-0.5 text-sm text-body">Add your contact and company details, then save to continue to your dashboard.</p></div>
          </div>}
          {message && (message === "Profile saved." ? <InlineSuccess message={message} /> : <InlineError message={message} />)}
          <div className="flex items-center gap-4 rounded-xl bg-surface-2 p-4">
            <Avatar name={name} src={photoUrl} size="xl" label="Profile photo" />
            <div className="min-w-0"><p className="truncate text-base font-semibold text-ink">{name}</p><p className="truncate text-sm text-muted">{user.email}</p></div>
          </div>
          <div>
            <label htmlFor="profile-avatar" className={labelClass}>Profile photo</label>
            <input id="profile-avatar" ref={fileRef} name="avatar" type="file" accept={AVATAR_ACCEPT_ATTRIBUTE}
              onChange={event => {
                const file = event.currentTarget.files?.[0];
                if (file && (!AVATAR_ACCEPT_ATTRIBUTE.split(",").includes(file.type) || file.size > 5 * 1024 * 1024)) {
                  event.currentTarget.value = ""; setPreview(""); setMessage("Choose a JPG, PNG or WEBP image up to 5 MB."); return;
                }
                setMessage(""); setRemove(false); setPreview(file ? URL.createObjectURL(file) : "");
              }}
              className="block w-full cursor-pointer rounded-lg border border-line bg-white text-sm text-muted shadow-xs transition file:mr-4 file:h-10 file:cursor-pointer file:border-0 file:border-r file:border-line file:bg-surface-2 file:px-4 file:text-sm file:font-semibold file:text-body hover:file:bg-surface-3" />
            <p className={helpTextClass}>JPG, PNG or WEBP, max 5 MB.</p>
            {user.avatarUrl && <label className="mt-3 inline-flex items-center gap-2 text-sm text-body">
              <input className={checkboxClass} name="removeAvatar" value="true" type="checkbox" checked={remove} onChange={event => {
                setRemove(event.target.checked); setPreview(""); if (fileRef.current) fileRef.current.value = "";
              }} />Remove my current photo</label>}
          </div>
          {fields.map(([key, label, max]) => <div key={key}>
            <label htmlFor={key} className={labelClass}>{label}</label>
            <input id={key} name={key} required maxLength={max} value={value(key)} onChange={event => setDraft({...draft, [key]:event.target.value})}
              type={key === "phoneNumber" ? "tel" : "text"} className={inputClass} />
          </div>)}
          <div className="flex justify-end border-t border-line-soft pt-5"><Button type="submit" loading={busy}>{busy ? "Saving..." : "Save profile"}</Button></div>
        </form>
      </Card>
      <Card title="Profile preview" description="A live preview of your HR profile." className="xl:sticky xl:top-6 xl:self-start">
        <div className="flex items-center gap-3"><Avatar name={name} src={photoUrl} size="lg" />
          <div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{name}</p><p className="break-words text-sm text-muted">{value("companyName") || "Add your company"}</p></div>
        </div>
        <p className="mt-4 break-words text-sm text-body">{value("companyLocation")}</p>
        <p className="text-sm text-muted">{value("phoneNumber")}</p>
        <div className="mt-5 border-t border-line-soft pt-4">
          <div className="flex justify-between text-sm font-medium text-body"><span>Profile strength</span><span>{strength}%</span></div>
          <div role="progressbar" aria-label="Profile strength" aria-valuenow={strength} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-brand-600 transition-[width]" style={{width: strength + "%"}} />
          </div>
        </div>
      </Card>
    </div>
  </PortalPage>;
}