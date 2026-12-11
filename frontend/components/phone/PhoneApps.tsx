"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeftIcon, CheckIcon, CopyIcon, PaperPlaneIcon } from "@radix-ui/react-icons";
import type { RawImage, Service } from "@/lib/portfolio";
import { greeting, mailtoFits, mailtoHref } from "@/lib/phone";
import { SanityImage } from "@/components/ui/SanityImage";
import { useCopy } from "@/hooks/useCopy";

const PILL = "inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs text-text-primary hover:border-primary";

function AppHeader({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2.5">
      <button type="button" aria-label="Back" onClick={onBack} className="rounded-full p-1.5 text-primary hover:bg-line">
        <ArrowLeftIcon aria-hidden="true" />
      </button>
      {children}
      <h2 className="truncate font-display text-sm text-text-primary">{title}</h2>
    </div>
  );
}

interface MessagesAppProps {
  name: string;
  email: string;
  blurb?: string;
  photo?: RawImage;
  /** Sent bubbles; owned by PhoneScreen so they survive going home and back within one open. */
  sent: string[];
  onSent: (text: string) => void;
  onBack: () => void;
}

/** A chat with the owner. Send hands the text to the visitor's mail app; copy buttons cover webmail users. */
export function MessagesApp({ name, email, blurb, photo, sent, onSent, onBack }: MessagesAppProps) {
  const [draft, setDraft] = useState("");
  const message = useCopy();
  const address = useCopy();
  const last = sent.at(-1);
  const tooLong = !mailtoFits(email, draft.trim());

  const send = () => {
    const text = draft.trim();
    if (!text || tooLong) return;
    onSent(text);
    setDraft("");
    window.open(mailtoHref(email, text), "_self");
  };

  return (
    <>
      <AppHeader title={name} onBack={onBack}>
        {photo?.asset?._ref ? (
          <SanityImage image={photo} width={64} alt="" className="h-7 w-7 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-line font-display text-xs text-primary">
            {name.charAt(0)}
          </span>
        )}
      </AppHeader>

      <ol className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-4">
        <li className="max-w-[85%] self-start rounded-2xl rounded-bl-sm bg-line px-3 py-2 text-sm text-text-primary">{greeting(blurb)}</li>
        {sent.map((text, i) => (
          <li key={i} className="max-w-[85%] self-end whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-ink">
            {text}
          </li>
        ))}
        {last && (
          <li className="mt-1 flex flex-col items-end gap-2 text-right text-xs text-text-secondary">
            <span>Opening your mail app…</span>
            <span>No mail app?</span>
            <span className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => message.copy(last)} className={PILL}>
                {message.copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
                {message.copied ? "Copied" : "Copy message"}
              </button>
              <button type="button" onClick={() => address.copy(email)} className={PILL}>
                {address.copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
                {address.copied ? "Copied" : "Copy email"}
              </button>
            </span>
          </li>
        )}
      </ol>
      <p aria-live="polite" className="sr-only">
        {message.copied ? "Message copied to clipboard" : address.copied ? "Email copied to clipboard" : ""}
      </p>

      {tooLong && (
        <p id="phone-too-long" className="shrink-0 px-3 pt-2 text-xs text-primary">
          Too long for a mail link. Shorten it, or copy it into your email.
        </p>
      )}
      <form
        className="flex shrink-0 items-end gap-2 border-t border-line p-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          data-autofocus
          aria-label="Message"
          aria-describedby={tooLong ? "phone-too-long" : undefined}
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // isComposing: Enter that confirms an IME word (Japanese, Chinese, Korean) must not send.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Write a message"
          className="min-h-0 flex-1 resize-none rounded-2xl border border-line bg-background px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary focus:border-primary focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={!draft.trim() || tooLong}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-ink disabled:opacity-40"
        >
          <PaperPlaneIcon aria-hidden="true" />
        </button>
      </form>
    </>
  );
}

/** The owner's address with copy and a mailto link. */
export function MailApp({ email, onBack }: { email: string; onBack: () => void }) {
  const { copied, copy } = useCopy();
  return (
    <>
      <AppHeader title="Mail" onBack={onBack} />
      <div className="flex flex-1 flex-col gap-4 px-4 py-6">
        <p className="select-all break-all font-mono text-sm text-text-primary">{email}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-autofocus onClick={() => copy(email)} className={PILL}>
            {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <a href={`mailto:${email}`} className={PILL}>
            Open in mail app
          </a>
        </div>
        <p aria-live="polite" className="sr-only">
          {copied ? "Email copied to clipboard" : ""}
        </p>
      </div>
    </>
  );
}

/** What the owner can be hired for. */
export function ServicesApp({ services, onMessage, onBack }: { services: Service[]; onMessage?: () => void; onBack: () => void }) {
  return (
    <>
      <AppHeader title="Services" onBack={onBack} />
      <div
        data-autofocus
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto px-4 -outline-offset-2! [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]"
      >
        <ul className="divide-y divide-line">
          {services.map((s, i) => (
            <li key={i} className="py-4">
              {s.name && <h3 className="font-display text-sm text-text-primary">{s.name}</h3>}
              {s.description && <p className="mt-1 text-sm leading-relaxed text-text-secondary">{s.description}</p>}
            </li>
          ))}
        </ul>
      </div>
      {onMessage && (
        <div className="shrink-0 border-t border-line p-3">
          <button type="button" onClick={onMessage} className="w-full rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-ink hover:bg-primary/90">
            Message me
          </button>
        </div>
      )}
    </>
  );
}
