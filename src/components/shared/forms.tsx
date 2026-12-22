"use client";
import { useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { type Address } from "@/lib/contracts";
import { api, warn } from "@/stores/shop";
import { Button } from "../ui/button";
export function AddressFields({ value }: { value?: Address }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(
        [
          "name",
          "mobile",
          "house",
          "street",
          "landmark",
          "city",
          "state",
          "pin",
        ] as const
      ).map((k, i) => (
        <label key={k} className="capitalize">
          {
            [
              "Full name",
              "Mobile",
              "House no.",
              "Street",
              "Landmark",
              "City",
              "State",
              "PIN code",
            ][i]
          }
          <input
            name={k}
            defaultValue={value?.[k]}
            pattern={
              k === "mobile"
                ? "[6-9][0-9]{9}"
                : k === "pin"
                  ? "[1-9][0-9]{5}"
                  : undefined
            }
            required={k !== "landmark"}
            maxLength={120}
          />
        </label>
      ))}
      <select name="type" aria-label="Address type" defaultValue={value?.type}>
        {["Home", "Work", "Other"].map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </div>
  );
}
export function Upload({
  done,
  multiple = false,
}: {
  done: (url: string) => void;
  multiple?: boolean;
}) {
  const [busy, wait] = useState(false);
  return (
    <label>
      {busy ? "Uploading…" : "Upload image"}
      <input
        type="file"
        disabled={busy}
        multiple={multiple}
        accept="image/png,image/webp,image/jpeg"
        onChange={async (e) => {
          wait(true);
          try {
            for (const file of Array.from(e.target.files || [])) {
              const f = new FormData();
              f.set("file", file);
              const r = await fetch("/api/upload", { method: "POST", body: f }),
                v = await r.json();
              if (!r.ok) throw Error(v.error);
              done(v.url);
            }
          } catch (e) {
            warn(e);
          } finally {
            wait(false);
          }
        }}
      />
    </label>
  );
}
export function Action({
  action,
  fields = {},
  label,
  children,
  leave = false,
}: {
  action: string;
  fields?: Record<string, unknown>;
  label: string;
  children?: React.ReactNode;
  leave?: boolean;
}) {
  const [busy, wait] = useState(false),
    router = useRouter();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        try {
          await api(action, {
            ...fields,
            ...Object.fromEntries(new FormData(e.currentTarget)),
          });
          if (leave) {
            localStorage.removeItem("soundora-v1");
            router.replace("/");
            router.refresh();
          } else {
            toast.success("Saved");
            router.refresh();
          }
        } catch (e) {
          warn(e);
        } finally {
          wait(false);
        }
      }}
    >
      {children}
      <Button disabled={busy} variant="outline">
        {busy ? "Working…" : label}
      </Button>
    </form>
  );
}
