import {
  ChatBubbleIcon,
  EnvelopeClosedIcon,
  GitHubLogoIcon,
  InstagramLogoIcon,
  Link2Icon,
  LinkedInLogoIcon,
  TwitterLogoIcon,
} from "@radix-ui/react-icons";
import type { PhoneApp } from "@/lib/phone";

type Icon = typeof ChatBubbleIcon;

const SOCIAL: Record<string, { icon: Icon; tile: string }> = {
  linkedin: { icon: LinkedInLogoIcon, tile: "bg-[#2d5b8f] text-text-primary" },
  instagram: { icon: InstagramLogoIcon, tile: "bg-[#8f3d6b] text-text-primary" },
  github: { icon: GitHubLogoIcon, tile: "bg-line text-text-primary" },
  x: { icon: TwitterLogoIcon, tile: "bg-line text-text-primary" },
  twitter: { icon: TwitterLogoIcon, tile: "bg-line text-text-primary" },
};

function appIcon(app: PhoneApp): { icon: Icon; tile: string } {
  if (app.kind === "messages") return { icon: ChatBubbleIcon, tile: "bg-primary text-primary-ink" };
  if (app.kind === "mail") return { icon: EnvelopeClosedIcon, tile: "bg-secondary text-secondary-ink" };
  return SOCIAL[app.platform.toLowerCase()] ?? { icon: Link2Icon, tile: "bg-line text-text-primary" };
}

export function appLabel(app: PhoneApp): string {
  if (app.kind === "messages") return "Messages";
  if (app.kind === "mail") return "Mail";
  return app.platform === "linkedin" ? "LinkedIn" : app.platform.charAt(0).toUpperCase() + app.platform.slice(1);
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
