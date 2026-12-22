"use client";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { api, warn } from "@/stores/shop";
import { Button } from "../ui/button";
export function Login({
  back,
  google,
  connected,
}: {
  back: string;
  google: boolean;
  connected: boolean;
}) {
  const {
    register,
    handleSubmit,
    control,
    resetField,
    formState: { isSubmitting },
  } = useForm<{ to: string; code: string; factor: string }>();
  const [sent, stage] = useState(false),
    [time, tick] = useState(0),
    [mobile, method] = useState(false);
  const to = useWatch({ control, name: "to" });
  useEffect(() => {
    if (time) {
      const t = setTimeout(() => tick(time - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [time]);
  async function request(verify: boolean, code?: string, factor?: string) {
    try {
      await api(verify ? "verify" : "send", {
        to: mobile ? "+91" + to : to,
        code,
        factor,
      });
      if (verify) location.assign(back);
      else {
        stage(true);
        tick(30);
        resetField("code");
      }
    } catch (e) {
      warn(e);
    }
  }
  return (
    <div className="wrap section max-w-md stack">
      <h1>{sent ? "Check your " + (mobile ? "phone" : "email") : "Sign in"}</h1>
      {!connected && (
        <p>
          Local catalog preview. Sign-in needs MongoDB and a delivery provider.
        </p>
      )}
      {!sent && (
        <div>
          {["Email", "Mobile"].map((s, i) => (
            <button
              className="chip"
              key={s}
              aria-pressed={mobile === !!i}
              onClick={() => {
                method(!!i);
                resetField("to");
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <form
        className="stack"
        onSubmit={handleSubmit(({ code, factor }) =>
          request(sent, code, factor),
        )}
      >
        <label>
          {mobile ? "Mobile number (+91)" : "Email address"}
          <input
            type={mobile ? "tel" : "email"}
            pattern={mobile ? "[6-9][0-9]{9}" : undefined}
            required
            readOnly={sent}
            {...register("to")}
          />
        </label>
        {sent && (
          <>
            <label>
              Six-digit code
              <input
                className="text-center text-2xl tracking-[0.45em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                required
                pattern="[0-9]{6}"
                {...register("code")}
              />
            </label>
            <details>
              <summary>Staff sign-in</summary>
              <input
                aria-label="Authenticator code"
                placeholder="Authenticator code"
                maxLength={6}
                {...register("factor")}
              />
            </details>
          </>
        )}
        <Button disabled={isSubmitting || !connected}>
          {isSubmitting
            ? "Please wait…"
            : sent
              ? "Verify and sign in"
              : "Send code"}
        </Button>
      </form>
      {sent ? (
        <div className="between">
          <button onClick={() => stage(false)}>Change contact</button>
          <button disabled={time > 0} onClick={() => request(false)}>
            Resend {time ? time + "s" : ""}
          </button>
        </div>
      ) : (
        google && (
          <a
            className="btn outline-btn"
            href={"/api/google/start?back=" + encodeURIComponent(back)}
          >
            Continue with Google
          </a>
        )
      )}
    </div>
  );
}
