"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { BOOK_ASPECT, splitFaq } from "@/lib/book";
import { initials } from "@/lib/desktop";
import { heldSize } from "@/lib/held";
import { toPlainText, type ContentItem, type FaqItem } from "@/lib/portfolio";
import { ROOM_LABELS } from "@/lib/room";
import { RichText } from "@/components/ui/RichText";
import { SanityImage } from "@/components/ui/SanityImage";

const JP_CHARS = /[぀-ヿ㐀-䶿一-鿿]/;
const TURN_MS = 600;

const measure = () => heldSize(window.innerWidth, window.innerHeight, BOOK_ASPECT);

interface PageProps {
  side: "left" | "right";
  /** Scrolls under the keyboard once focused. */
  scrollRef?: Ref<HTMLDivElement>;
  label: string;
  footer?: ReactNode;
  children?: ReactNode;
}

/** One page, shaded towards the fold. */
function Page({ side, scrollRef, label, footer, children }: PageProps) {
  return (
    <div className="relative flex h-full flex-col bg-surface">
      <div
        ref={scrollRef}
        role="group"
        aria-label={label}
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6 -outline-offset-2! lg:p-8 [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]"
      >
        {children}
      </div>
      {footer && <div className={`flex shrink-0 px-4 pb-3 ${side === "right" ? "justify-end" : ""}`}>{footer}</div>}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 w-12 from-background/70 to-transparent ${side === "left" ? "right-0 bg-linear-to-l" : "left-0 bg-linear-to-r"}`}
      />
    </div>
  );
}

function Questions({ items }: { items: FaqItem[] }) {
  return (
    <dl className="space-y-4">
      {items.map((f, i) => (
        <div key={i}>
          <dt className="font-display text-base text-text-primary">{f.question}</dt>
          <dd className="mt-1 text-sm leading-normal text-pretty text-text-secondary">{f.answer}</dd>
        </div>
      ))}
    </dl>
  );
}

const TURN_BUTTON = "flex min-h-9 items-center gap-1 rounded-sm px-2 font-display text-sm text-primary hover:bg-line";

interface BookScreenProps {
  name: string;
  about: ContentItem;
  journal: ContentItem[];
  faq?: FaqItem[] | null;
  /** The book is open in front of the camera: it can be used. */
  ready: boolean;
  /** Printed while the book is held or on its way there; fades out as it goes back. */
  visible: boolean;
  reducedMotion: boolean;
  onOpenItem: (id: string) => void;
}

/** About, then the FAQ, on the open book's two pages; DesktopScene shows it at its held size so text is 1:1. */
export function BookScreen({ name, about, journal, faq, ready, visible, reducedMotion, onOpenItem }: BookScreenProps) {
  const [{ width, height }, setSize] = useState(measure);
  // Spread 0 is About, 1 the FAQ. Between them turns one leaf: About's right page in front, the FAQ's left behind.
  const [spread, setSpread] = useState<0 | 1>(0);
  const [turning, setTurning] = useState(false);
  const leaf = useRef<HTMLDivElement>(null);
  const turn = useRef<Animation | null>(null);
  const aboutRef = useRef<HTMLDivElement>(null);
  const faqRef = useRef<HTMLDivElement>(null);
  const [faqLeft, faqRight] = splitFaq(faq);
  const hasFaq = faqLeft.length > 0;

  // Put away: it opens on About again.
  if (!visible && spread !== 0) {
    setSpread(0);
    setTurning(false);
  }

  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (ready) (spread === 0 ? aboutRef : faqRef).current?.focus({ preventScroll: true });
  }, [ready, spread]);

  useEffect(() => {
    if (!ready || !hasFaq) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
      const to = e.key === "ArrowLeft" ? 0 : e.key === "ArrowRight" ? 1 : spread;
      if (to === spread) return;
      setSpread(to);
      setTurning(!reducedMotion);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready, hasFaq, spread, reducedMotion]);

  // Only while it turns is the leaf in 3D: at rest that would blur its text on high-density displays.
  useLayoutEffect(() => {
    if (!turning) {
      turn.current?.cancel();
      turn.current = null;
      return;
    }
    if (turn.current) {
      turn.current.reverse();
      return;
    }
    const a = leaf.current?.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(-180deg)" }], {
      duration: TURN_MS,
      easing: "ease-in-out",
      fill: "both",
    });
    if (!a) return;
    if (spread === 0) a.reverse();
    a.onfinish = () => setTurning(false);
    turn.current = a;
  }, [spread, turning]);

  const go = (to: 0 | 1) => {
    setSpread(to);
    setTurning(!reducedMotion);
  };

  const philosophy = about.philosophy?.trim();
  const jp = JP_CHARS.test(toPlainText(about.body)) ? "font-jp" : "";

  return (
    <section
      aria-label={ROOM_LABELS.about}
      inert={!ready}
      className={`relative bg-surface text-text-primary transition-opacity ease-in-out perspective-[2000px] motion-reduce:transition-none ${
        visible ? "opacity-100 delay-800 duration-300 starting:opacity-0" : "opacity-0 duration-200"
      }`}
      style={{ width, height }}
    >
      <div inert={spread !== 0} className="absolute inset-y-0 left-0 w-1/2">
        <Page side="left" label={name}>
          <div className="m-auto flex w-full flex-col items-center gap-5 text-center">
            {about.photo?.asset?._ref ? (
              <SanityImage image={about.photo} width={480} alt={about.photo.alt ?? ""} aspect="1/1" className="w-1/2 rounded-md border border-line" />
            ) : (
              <span aria-hidden="true" className="flex aspect-square w-1/3 items-center justify-center rounded-md bg-line font-display text-4xl text-primary">
                {initials(name)}
              </span>
            )}
            <p className="font-display text-2xl leading-tight text-balance">{name}</p>
            {philosophy && <blockquote className="max-w-[36ch] text-base leading-relaxed text-balance text-text-secondary">{philosophy}</blockquote>}
          </div>
        </Page>
      </div>

      <div inert={spread !== 1} className="absolute inset-y-0 right-0 w-1/2">
        <Page side="right" label="FAQ, continued">
          <Questions items={faqRight} />
        </Page>
      </div>

      <div
        ref={leaf}
        className={`absolute inset-y-0 w-1/2 origin-left ${turning ? "left-1/2 transform-3d will-change-transform" : spread === 0 ? "left-1/2" : "left-0"}`}
      >
        <div inert={spread !== 0} className={`absolute inset-0 ${turning ? "backface-hidden" : spread === 0 ? "" : "invisible"}`}>
          <Page
            side="right"
            scrollRef={aboutRef}
            label={ROOM_LABELS.about}
            footer={
              hasFaq && (
                <button type="button" onClick={() => go(1)} className={TURN_BUTTON}>
                  FAQ
                  <ChevronRightIcon aria-hidden="true" />
                </button>
              )
            }
          >
            <h2 className="mb-5 font-display text-3xl text-primary">{ROOM_LABELS.about}</h2>
            {about.body.length > 0 && <RichText value={about.body} className={`text-base leading-relaxed lg:text-lg ${jp}`} />}
            {journal.length > 0 && (
              <>
                <h3 className="mt-4 mb-2 font-display text-lg">Journal</h3>
                <ul>
                  {journal.map((entry) => (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => onOpenItem(entry.id)}
                        className="flex w-full flex-col items-start gap-0.5 border-t border-line py-3 text-left transition-colors hover:text-primary"
                      >
                        <span className="font-display text-base">{entry.title}</span>
                        {entry.date && <span className="font-mono text-sm uppercase tracking-wide text-text-secondary">{entry.date}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Page>
        </div>
        <div
          inert={spread !== 1}
          className={`absolute inset-0 ${turning ? "rotate-y-180 backface-hidden" : spread === 1 ? "" : "invisible"}`}
        >
          <Page
            side="left"
            scrollRef={faqRef}
            label="FAQ"
            footer={
              <button type="button" onClick={() => go(0)} className={TURN_BUTTON}>
                <ChevronLeftIcon aria-hidden="true" />
                {ROOM_LABELS.about}
              </button>
            }
          >
            <h2 className="mb-3 font-display text-2xl text-primary">FAQ</h2>
            <Questions items={faqLeft} />
          </Page>
        </div>
      </div>
    </section>
  );
}
