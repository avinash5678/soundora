"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Secret } from "otpauth";
import { api, warn } from "@/stores/shop";
import { Upload, Action } from "../shared/forms";
import { Button } from "../ui/button";
type Entry = Record<string, unknown>;
const omit = [
  "_id",
  "createdAt",
  "used",
  "key",
  "rating",
  "reviews",
  "sold",
  "discount",
];
function normalize(row: Entry) {
  return Object.fromEntries(
    Object.entries(row).filter(([k]) => !omit.includes(k)),
  );
}
export function Enroll() {
  const [secret, show] = useState("");
  return (
    <details>
      <summary>Staff authenticator setup</summary>
      {secret ? (
        <Action action="enroll" fields={{ secret }} label="Confirm enrollment">
          <p>
            For staff invitations only. Add this private key to your
            authenticator.
          </p>
          <code>{secret}</code>
          <input placeholder="Six-digit code" name="token" required />
        </Action>
      ) : (
        <button onClick={() => show(new Secret({ size: 20 }).base32)}>
          Create a setup key
        </button>
      )}
    </details>
  );
}
export function Editor({
  kind,
  entry,
  create = false,
}: {
  kind: string;
  entry: Entry;
  create?: boolean;
}) {
  const [row, set] = useState(normalize(entry)),
    router = useRouter();
  const update = (k: string, value: unknown) =>
    set((old) => ({ ...old, [k]: value }));
  return (
    <details>
      <summary>
        {create
          ? "+ Create " + kind
          : String(row.name || row.headline || row.code || "Store settings")}
      </summary>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            const data = Object.fromEntries(
              Object.entries(row).map(([k, v]) => [
                k,
                typeof entry[k] === "object" && typeof v === "string"
                  ? JSON.parse(v)
                  : v,
              ]),
            );
            await api("manage", { kind, data });
            toast.success("Saved");
            router.refresh();
          } catch (e) {
            warn(e);
          }
        }}
      >
        <div className="admin-fields">
          {Object.entries(row)
            .filter(([k]) => k !== "updatedAt")
            .map(([k, v]) => (
              <label key={k}>
                {k}
                {typeof entry[k] === "object" ? (
                  <textarea
                    spellCheck={false}
                    value={
                      typeof v === "string" ? v : JSON.stringify(v, null, 2)
                    }
                    onChange={(e) => update(k, e.target.value)}
                  />
                ) : typeof v === "boolean" ? (
                  <input
                    className="ml-3"
                    type="checkbox"
                    checked={v}
                    onChange={(e) => update(k, e.target.checked)}
                  />
                ) : (
                  <input
                    type={typeof v === "number" ? "number" : "text"}
                    value={String(v)}
                    onChange={(e) =>
                      update(
                        k,
                        typeof v === "number"
                          ? +e.target.value
                          : e.target.value,
                      )
                    }
                    readOnly={!create && ["slug", "code"].includes(k)}
                  />
                )}
              </label>
            ))}
        </div>
        {["products", "categories", "banners"].includes(kind) && (
          <Upload
            multiple={kind === "products"}
            done={(url) =>
              set((old) =>
                kind === "products"
                  ? {
                      ...old,
                      images: [
                        ...(typeof old.images === "string"
                          ? JSON.parse(old.images)
                          : (old.images as string[])),
                        url,
                      ],
                    }
                  : { ...old, image: url },
              )
            }
          />
        )}
        <Button>Save changes</Button>
      </form>
    </details>
  );
}
export function Export({ rows, kind }: { rows: Entry[]; kind: string }) {
  const router = useRouter();
  return (
    <div className="stack">
      <button
        className="more"
        onClick={() => {
          const text =
            kind === "products"
              ? "product\r\n" +
                rows
                  .map(
                    (row) =>
                      '"' +
                      JSON.stringify(normalize(row)).replaceAll('"', '""') +
                      '"',
                  )
                  .join("\r\n")
              : JSON.stringify(rows, null, 2);
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([text]));
          a.download = kind + (kind === "products" ? ".csv" : ".json");
          a.click();
          URL.revokeObjectURL(a.href);
        }}
      >
        Export this page ↓
      </button>
      {kind === "products" && (
        <label>
          Import product CSV
          <input
            type="file"
            accept=".csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f)
                try {
                  await api("manage", { kind: "import", data: await f.text() });
                  toast.success("Imported");
                  router.refresh();
                } catch (e) {
                  warn(e);
                }
            }}
          />
        </label>
      )}
    </div>
  );
}
export function Staff({
  id,
  role,
  suspended,
}: {
  id: string;
  role: string;
  suspended: boolean;
}) {
  const [value, set] = useState(role);
  return (
    <div className="stack">
      <select
        aria-label="Role"
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {["Admin", "Customer", "Super Admin"].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <Action
        action="manage"
        fields={{ kind: "staff", data: { key: id, role: value, suspended } }}
        label="Update role"
      />
      <Action
        action="manage"
        fields={{
          kind: "staff",
          data: { key: id, role, suspended: !suspended },
        }}
        label={suspended ? "Restore" : "Suspend"}
      />
    </div>
  );
}
