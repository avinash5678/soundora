"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, warn } from "@/stores/shop";
import { Upload, Action } from "./shared/forms";
import { Button } from "./ui/button";
export function LinkContact({ mobile }: { mobile: boolean }) {
  const [to, set] = useState(""),
    [sent, stage] = useState(false),
    router = useRouter();
  return (
    <details>
      <summary>Verify {mobile ? "mobile number" : "email"}</summary>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            if (sent) {
              await api("link", {
                to,
                code: new FormData(e.currentTarget).get("code"),
              });
              router.refresh();
              toast.success("Contact verified");
            } else {
              await api("send", { to });
              stage(true);
            }
          } catch (e) {
            warn(e);
          }
        }}
      >
        <input
          readOnly={sent}
          placeholder={mobile ? "+91 followed by ten digits" : "Email address"}
          value={to}
          required
          onChange={(e) => set(e.target.value)}
        />
        {sent && (
          <input
            name="code"
            required
            autoComplete="one-time-code"
            placeholder="Six-digit code"
            pattern="[0-9]{6}"
          />
        )}
        <Button>{sent ? "Verify" : "Send code"}</Button>
        {sent && (
          <button type="button" onClick={() => stage(false)}>
            Change or resend
          </button>
        )}
      </form>
    </details>
  );
}
export function Profile({
  uploads,
  name,
  photo,
  notifications,
}: {
  name: string;
  photo?: string;
  notifications: boolean;
  uploads: boolean;
}) {
  const [image, set] = useState(photo),
    router = useRouter();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          await api("profile", {
            name: f.get("name"),
            photo: image,
            notifications: f.has("notify"),
          });
          toast.success("Profile saved");
          router.refresh();
        } catch (e) {
          warn(e);
        }
      }}
    >
      <input
        aria-label="Name"
        name="name"
        placeholder="Full name"
        required
        defaultValue={name}
      />
      {uploads && <Upload done={set} />}
      <label>
        <input name="notify" defaultChecked={notifications} type="checkbox" />{" "}
        Product news and offers
      </label>
      <Button>Save profile</Button>
    </form>
  );
}
export function WriteReview({ slug }: { slug: string }) {
  const [images, set] = useState<string[]>([]);
  return (
    <Action action="review" label="Submit review" fields={{ slug, images }}>
      <select name="stars" aria-label="Rating">
        {[5, 4, 3, 2, 1].map((n) => (
          <option value={n} key={n}>
            {n} stars
          </option>
        ))}
      </select>
      <textarea required name="body" placeholder="Your review" />
      <Upload
        multiple
        done={(url) => set((old) => [...old, url].slice(0, 4))}
      />
      {images.length} photos
    </Action>
  );
}
