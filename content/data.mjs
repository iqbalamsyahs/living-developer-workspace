// Content migrated from the owner's Framer site (home, /services, /contact).
// Marked "mine" where the Framer site has no text for it.
const IMG = (id) => `https://framerusercontent.com/images/${id}`;

export const email = "ialamsyah92@gmail.com";

export const stack = [
  ...["Next.js", "React JS", "Laravel", "Vue JS", "Svelte", "Express JS", "Tailwind CSS", "Bootstrap", "Redux", "Pinia", "Axios"].map((name) => ({ name, category: "framework" })),
  ...["PHP", "JavaScript", "TypeScript"].map((name) => ({ name, category: "language" })),
  ...["Sanity", "Git", "Node JS", "Jira", "Trello", "Figma", "Framer"].map((name) => ({ name, category: "tool" })),
  ...["MySQL", "MongoDB"].map((name) => ({ name, category: "database" })),
  ...["Claude Code", "Codex", "Gemini"].map((name) => ({ name, category: "ai" })),
];

export const aiNote =
  "AI-assisted development: I plan, build and review with Claude Code, and switch models when a task needs it.";

export const services = [
  { name: "Web Dev", description: "Developing fast, scalable, and high-performance web applications tailored to your needs." },
  { name: "Landing Page Dev", description: "Designing high-converting and responsive landing pages that drive engagement and conversions." },
  { name: "CMS Dev", description: "Developing flexible and user-friendly content management systems for effortless content control." },
  // mine: the Framer text for this card repeats a performance blurb
  { name: "API Integration", description: "Connecting web apps to third-party and internal APIs for reliable, well-structured data flow." },
];

export const faq = [
  ["Can you work with clients remotely?", "Absolutely! I have experience working with clients from all around the world. Through effective communication channels such as email, video calls, and project management tools, I ensure seamless collaboration regardless of geographical location."],
  ["How long does it typically take to complete a project?", "The timeline for each project varies depending on its scope and complexity. Factors such as the number of pages, functionalities required, and client feedback process can impact the timeline. Upon discussing your project requirements, I will provide you with a realistic timeline and keep you updated throughout the process."],
  ["Do you offer website maintenance?", "Yes, I offer website maintenance services to ensure your website remains up to date, secure, and optimized. From content updates and bug fixes to performance optimization and security enhancements, I can provide ongoing support to keep your website running smoothly."],
  ["Can you optimize my website?", "Certainly! I incorporate search engine optimization (SEO) best practices into my web design process. This includes using relevant keywords, optimizing meta tags, creating search engine-friendly URLs, and ensuring your website has a solid foundation for better search engine visibility."],
  ["Will my website be mobile-friendly?", "Absolutely! Mobile responsiveness is a top priority in today's digital landscape. I design and develop websites that are fully responsive and adapt seamlessly to various devices and screen sizes. Your website will provide an optimal user experience whether accessed from desktops, smartphones, or tablets."],
  ["Can you integrate third-party tools into my website?", "Yes, I have experience integrating various third-party tools, plugins, and platforms into websites. Whether you need to integrate e-commerce functionalities, social media integration, email marketing services, or any other specific requirements, I can help you find the right solutions and ensure smooth integration."],
  ["How do you handle website revisions?", "I value your input and collaboration throughout the design process. Upon completing the initial design, I provide you with an opportunity to review and provide feedback. I incorporate your suggestions and revisions to ensure the final product aligns with your vision."],
  ["What are your payment terms?", "Payment terms may vary depending on the project scope and duration. Generally, I require a percentage of the total project cost as an upfront deposit before commencing work."],
].map(([question, answer]) => ({ question, answer }));

export const socials = [
  { platform: "linkedin", url: "https://www.linkedin.com/in/iqbal-alamsyah-63808b1a5/" },
  { platform: "instagram", url: "https://www.instagram.com/iqbalamsyahs/" },
  { platform: "x", url: "https://x.com/iqbalamsyahs" },
  { platform: "facebook", url: "https://web.facebook.com/m.s.12327" },
];

// Owner-approved About copy: one string per paragraph.
export const bio = [
  "I'm Iqbal, a frontend web developer from Bandung, Indonesia. Since 2021 I've worked at Aegislabs, building applications with Laravel, React, and Vue, including asset and project management systems for PLN.",
  "Outside the day job I take on freelance work: web apps, landing pages that convert, CMS tools teams can run themselves, and API integrations. I work remotely with clients anywhere, and I care about the details users feel: speed, responsiveness, and a clean handoff.",
];

export const philosophy =
  "Good software is like a well-lit room: you find what you need without looking for the switch.";

export const photo ={ url: IMG("1yCelgDI6rlFZFD7urP97WH5mHo.jpg"), alt: "Portrait of Iqbal Alamsyah" };

// Newest first; the profile references them in this order.
export const experiences = [
  {
    id: "experience-aegislabs",
    position: "Frontend Web Developer",
    company: "Aegislabs",
    startDate: "2021-11-22",
    description:
      "Developing several applications as Frontend Web Developer using Framework Laravel for PHP, Library React JS and Framework Vue for Javascript",
  },
  {
    // Created in Studio; id kept so a re-import updates it instead of duplicating.
    id: "cb9ec3ea-7187-4584-9aa0-f44d4830f142",
    position: "QA Intern",
    company: "PT Walden Global Service",
    startDate: "2018-11-01",
    endDate: "2019-01-31",
    description:
      "Tested a B2B application, manually and with automated checks, tracking test cases in Excel templates and sending a daily test report by email.",
  },
];

export const projects = [
  { slug: "cmms", category: "dashboards", context: "office", title: "CMMS", summary: "Asset management system for PLN to track and optimize infrastructure.", cover: "khDIuRGz8gSYGcXkUA2bq0S0E.png" },
  { slug: "new-virtual-cubicle", category: "dashboards", context: "office", title: "New Virtual Cubicle", summary: "Project management system for PLN to track and optimize corporate operations.", cover: "qQe5OfCN6BkIgNs976uijl7PzSI.png" },
  { slug: "vyneapple-landing", category: "e-learning", context: "office", title: "Landing Page Vyneapple", summary: "A promotional website Vyneapple’s features, benefits, and e-learning solutions.", cover: "trl2CxvubG85BKjT1uQol5KwvQ.png", href: "https://vyneapple.com/" },
  { slug: "vyneapple-app", category: "e-learning", context: "office", title: "Web Apps Vyneapple", summary: "E-learning platform for elementary schools in Indonesia with interactive features.", cover: "GYaIHoLpq6UGiIRbGXoYLPawS0.png", href: "https://apps.vyneapple.com/" },
  { slug: "vyneapple-cms", category: "e-learning", context: "office", title: "CMS Vyneapple", summary: "A content management system for managing e-learning materials and user data.", cover: "w5aSxhiWw5cyKr2goYWS6Jn6pKQ.png" },
  { slug: "mindtrex-academy", category: "e-learning", context: "office", title: "Mindtrex Academy", summary: "A promotional website Mindtrex's features, benefits, and e-learning solutions.", cover: "LeM36v9YA03EiRKlnS9G9ZiJM.png", href: "https://mindtrexacademy.com/" },
]
  .map((p) => ({ ...p, coverUrl: IMG(p.cover) }))
  // Drafted in docs/projects/; screenshots live in content/images/.
  .concat([
    {
      "slug": "cengli",
      "category": "web-apps",
      "context": "personal",
      "title": "Cengli — Group Expense Splitting App",
      "date": "2026-02",
      "role": "Full-stack Developer",
      "summary": "A mobile-first web app for splitting group expenses. Friends log who paid, split a bill evenly or item by item with tax and discount shared proportionally, and get a short list of transfers that settles everyone up.",
      "techStack": [
        "Next.js 16 (App Router, Server Actions)",
        "React 19",
        "TypeScript",
        "Tailwind CSS 4, shadcn/ui (Radix)",
        "Drizzle ORM, Neon Postgres",
        "Clerk (auth)"
      ],
      "highlights": [
        "Designed the Postgres schema in Drizzle: groups, members, expenses, receipt line items, cached per-member splits, contacts, and one-time invitation tokens",
        "Built itemized receipt splitting: each line item is assigned to a member, and tax and discount are spread across items in proportion to their price, then rounded per member",
        "Wrote a greedy settlement planner that matches the largest debtors with the largest creditors to suggest a short list of transfers",
        "Supported \"ghost\" members (people without an account) so a group can be tracked before everyone signs up; a single-use invite link later binds the ghost member to the real Clerk user, keeping their history",
        "Recorded payments as settlement entries in the same ledger, so balances update without a separate payments table",
        "Added a reusable contact list, group settings (rename, delete, manage members), a profile page, dark mode, and toast feedback",
        "Mobile-first layout with a bottom navigation bar; amounts formatted in Rupiah with `Intl.NumberFormat`"
      ],
      "links": [
        {
          "label": "GitHub",
          "href": "https://github.com/iqbalamsyahs/cengli"
        }
      ],
      "body": [
        "Splitting a dinner bill gets messy when everyone ordered something different and the receipt has tax, service, and a discount. Cengli lets one person log the receipt line by line, assign each item to whoever ate it, and spreads the extra charges fairly across everyone.",
        "Each group keeps a running balance per member. From those balances the app suggests the fewest practical transfers to settle up, and a payment is logged as a settlement entry in the same history. Friends who have not signed up yet can be added by name and later claim their spot through a one-time invite link.",
        "I built it alone in a few days with Next.js Server Actions, Drizzle on Neon Postgres, and Clerk for sign-in.",
        "Screenshots use sanitized data."
      ],
      "coverFile": "cengli/cover.png",
      "galleryFiles": [
        "cengli/07b-itemized-receipt-full.png",
        "cengli/04-settle-up.png",
        "cengli/02-group-detail.png",
        "cengli/01-groups.png",
        "cengli/08-balances-dark.png"
      ]
    },
    {
      "slug": "acfc-corporate-group-website",
      "category": "websites",
      "context": "freelance",
      "title": "ACFC Corporate Group Website",
      "date": "2025-05 – 2025-08",
      "role": "Frontend Developer",
      "summary": "Company profile website for ACFC (Australian Capital Finance Corporation), an investment and development group: a single-page site covering services, projects, sub-companies, and leadership, with themed detail pages per sub-company, built as a fully static Next.js export.",
      "techStack": [
        "Next.js 15 (App Router, static export)",
        "React 19",
        "TypeScript",
        "Tailwind CSS 4",
        "Swiper",
        "react-scroll",
        "GitHub Actions (FTP deploy)"
      ],
      "highlights": [
        "Built the one-page layout: hero, about, services, projects, sub-companies, organization, contact, and contact form sections, with scroll-linked navbar navigation",
        "Built per-sub-company detail pages and per-person organization pages from typed data, pre-rendered with `generateStaticParams` and falling back to `notFound()`",
        "Added per-sub-company theming (colors, borders, decorative patterns) that drives both the page and the navbar",
        "Built Swiper sliders for services and projects, and a project card showing structured project specs (area, units, phase, status, budget)",
        "Made the full site responsive across mobile, tablet, and desktop",
        "Set up static export (`output: 'export'`, unoptimized images) and a GitHub Actions workflow that builds and deploys to shared hosting over FTP",
        "Before that, built the first version as a static HTML/CSS/Bootstrap 5 landing page"
      ],
      "links": [
        {
          "label": "Visit site",
          "href": "https://acfcapitals.com/"
        }
      ],
      "body": [
        "This project is the company profile website for ACFC (Australian Capital Finance Corporation), an investment and development group with several sub-companies. Visitors scroll through one page covering the group's services, flagship projects, sub-companies, and leadership, then reach out through a contact form.",
        "I built it as part of the Zynera team. It started as a static HTML and Bootstrap landing page, which I later rebuilt in Next.js and TypeScript. Content lives in typed data files, so each sub-company and each leader gets a pre-rendered detail page, and each sub-company page carries its own color theme and patterns. The site exports to plain static files, and a GitHub Actions workflow deploys it to shared hosting over FTP."
      ],
      "coverFile": "acfc/01-home-hero.png",
      "galleryFiles": [
        "acfc/02-services.png",
        "acfc/03-sub-company.png",
        "acfc/04-mobile.png"
      ]
    }
  ]);
