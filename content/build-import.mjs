// Usage: node content/build-import.mjs  ->  content/content.ndjson
import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { bio, email, experiences, faq, philosophy, photo, projects, services, socials, stack } from "./data.mjs";

const keyed = (prefix, items) => items.map((item, i) => ({ _key: `${prefix}${i}`, ...item }));
// `_sanityAsset` sits on the image object itself; the importer uploads the URL and writes `asset._ref`.
const image = (url, alt) => ({ _type: "image", _sanityAsset: `image@${url}`, alt });
// Local screenshots: absolute file URL resolved from this script, so the importer finds them on the owner's machine.
const localUrl = (file) => pathToFileURL(fileURLToPath(new URL(`./images/${file}`, import.meta.url))).href;
const opt = (key, value) => (value?.length ? { [key]: value } : {});
const block = (text, i = 0) => ({
  _type: "block",
  _key: `b${i}`,
  style: "normal",
  markDefs: [],
  children: [{ _type: "span", _key: "s0", marks: [], text }],
});

// Order matters for the importer: referenced documents come before the profile.
const docs = [
  ...experiences.map((e) => ({
    _id: e.id,
    _type: "experience",
    position: e.position,
    company: e.company,
    startDate: e.startDate,
    ...(e.endDate ? { endDate: e.endDate } : {}),
    description: [block(e.description)],
  })),
  ...projects.map((p) => ({
    _id: `project-${p.slug}`,
    _type: "project",
    title: p.title,
    slug: { _type: "slug", current: p.slug },
    summary: p.summary,
    category: p.category,
    context: p.context,
    ...opt("date", p.date),
    ...opt("role", p.role),
    ...opt("techStack", p.techStack),
    ...opt("highlights", p.highlights),
    ...opt("body", p.body?.map(block)),
    coverImage: p.coverFile ? image(localUrl(p.coverFile), p.title) : image(p.coverUrl, p.title),
    ...opt("gallery", p.galleryFiles?.map((f, i) => ({ _key: `g${i}`, ...image(localUrl(f), p.title) }))),
    ...opt(
      "links",
      p.links?.map((l, i) => ({ _type: "link", _key: `l${i}`, ...l })) ??
        (p.href ? [{ _type: "link", _key: "l0", label: "Visit site", href: p.href }] : undefined),
    ),
  })),
  {
    _id: "profile",
    _type: "profile",
    name: "Iqbal Alamsyah",
    heroTagline:
      "Frontend Web Developer at Aegislabs since 2021, building web apps, landing pages, and CMS with React, Vue, and Laravel.",
    bio: bio.map(block),
    philosophy,
    photo: image(photo.url, photo.alt),
    availability: { isAvailable: true, statusText: "Available for work", timezone: "Asia/Jakarta" },
    experiences: experiences.map((e, i) => ({ _type: "reference", _key: `e${i}`, _ref: e.id })),
    stack: keyed("st", stack),
    services: keyed("sv", services),
    faq: keyed("fq", faq),
    contact: {
      email,
      blurb: "Connect with Me Today. Let's Create Something Amazing Together!",
      socials: keyed("so", socials),
    },
  },
];

writeFileSync(new URL("./content.ndjson", import.meta.url), docs.map((d) => JSON.stringify(d)).join("\n") + "\n");
console.log(`wrote ${docs.length} documents`);
