"use client";

import { useActionState, useTransition, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import type { ActionState } from "@/lib/action-state";

export function ActionForm({ action, className, children, hideFieldsOnSuccess = false }: {
  action: (state: ActionState, data: FormData) => Promise<ActionState>;
  className?: string; children: ReactNode; hideFieldsOnSuccess?: boolean;
}) {
  const [state, dispatch] = useActionState(action, {});
  const [pending, start] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    const prompt = submitter?.getAttribute("data-confirm");
    if (prompt && !window.confirm(prompt)) return;
    start(() => dispatch(data));
  }
  return <form action={dispatch} onSubmit={submit} className={className}>
    {!(hideFieldsOnSuccess && state.ok) && <fieldset disabled={pending}>{children}</fieldset>}
    {pending && <p role="status" className="muted"><LoaderCircle size={16} className="spin" /> Đang xử lý…</p>}
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    {state.message && !state.error && <p className="form-success" role="status">{state.message}</p>}
  </form>;
}

export function Submit({ children, name, value, kind = "primary", confirm }: {
  children: ReactNode; name?: string; value?: string; kind?: "primary" | "outline" | "danger"; confirm?: string;
}) {
  const { pending } = useFormStatus();
  return <button type="submit" className={`button ${kind}`} name={name} value={value} disabled={pending} data-confirm={confirm}>{children}</button>;
}
