import type { ComponentType } from "react";
import {
  ChatBubbleIcon,
  EnvelopeClosedIcon,
  GitHubLogoIcon,
  InstagramLogoIcon,
  LayersIcon,
  Link2Icon,
  LinkedInLogoIcon,
} from "@radix-ui/react-icons";
import { socialName, type PhoneApp } from "@/lib/phone";

type Icon = ComponentType<{ className?: string; preserveAspectRatio?: string }>;

function XLogoIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function FacebookLogoIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
    </svg>
  );
}

const SOCIAL: Record<string, { icon: Icon; tile: string }> = {
  linkedin: { icon: LinkedInLogoIcon, tile: "bg-[#2d5b8f] text-text-primary" },
  instagram: { icon: InstagramLogoIcon, tile: "bg-[#8f3d6b] text-text-primary" },
  github: { icon: GitHubLogoIcon, tile: "bg-line text-text-primary" },
  x: { icon: XLogoIcon, tile: "bg-line text-text-primary" },
  facebook: { icon: FacebookLogoIcon, tile: "bg-[#2f4f8f] text-text-primary" },
  twitter: { icon: XLogoIcon, tile: "bg-line text-text-primary" },
};

function appIcon(app: PhoneApp): { icon: Icon; tile: string } {
  if (app.kind === "messages") return { icon: ChatBubbleIcon, tile: "bg-primary text-primary-ink" };
  if (app.kind === "mail") return { icon: EnvelopeClosedIcon, tile: "bg-secondary text-secondary-ink" };
  if (app.kind === "services") return { icon: LayersIcon, tile: "bg-[#3f7a63] text-text-primary" };
  return SOCIAL[app.platform.toLowerCase()] ?? { icon: Link2Icon, tile: "bg-line text-text-primary" };
}

export function appLabel(app: PhoneApp): string {
  if (app.kind === "messages") return "Messages";
  if (app.kind === "mail") return "Mail";
  if (app.kind === "services") return "Services";
  return socialName(app.platform);
}

/** Rounded app tile with its glyph, in palette colors. */
export function AppTile({ app }: { app: PhoneApp }) {
  const { icon: Glyph, tile } = appIcon(app);
  return (
    <span aria-hidden="true" className={`flex aspect-square w-full items-center justify-center rounded-[22%] ${tile}`}>
      <Glyph className="h-[45%] w-[45%]" />
    </span>
  );
}

/** The tile stretched over an app's screen: squeezed back to a tile's size, it looks like the icon. */
export function AppCover({ app }: { app: PhoneApp }) {
  const { icon: Glyph, tile } = appIcon(app);
  return (
    <span className={`flex h-full w-full items-center justify-center ${tile}`}>
      <Glyph preserveAspectRatio="none" className="h-[45%] w-[45%]" />
    </span>
  );
}
