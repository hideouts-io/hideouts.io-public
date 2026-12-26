export type ShowcaseKind = 'app' | 'website' | 'experiment';
export type ShowcaseStage = 'preview' | 'in-development' | 'prototype';
export type ShowcasePlatform = 'iOS' | 'macOS' | 'Web' | 'Mobile' | 'Python CLI' | 'CLI';

/** Public source destinations independently reviewed for this curated catalog. */
export const PUBLIC_SHOWCASE_SOURCES = {
  'qia-backup': 'https://github.com/hideouts-io/Qia-Backup',
} as const;
export type PublicShowcaseSourceUrl = (typeof PUBLIC_SHOWCASE_SOURCES)[keyof typeof PUBLIC_SHOWCASE_SOURCES];

export type ShowcaseSource =
  | { availability: 'closed-source'; sourceUrl?: never }
  | { availability: 'unpublished'; sourceUrl?: never }
  | { availability: 'public'; sourceUrl: PublicShowcaseSourceUrl };

export interface ShowcaseArtwork {
  label: 'Promotional illustration';
  alt: string;
  card: `/branding/${string}/project-card.webp`;
  desktop: `/branding/${string}/hero-desktop.webp`;
  tablet: `/branding/${string}/hero-tablet.webp`;
  mobile: `/branding/${string}/hero-mobile.webp`;
  share: `/branding/${string}/og-image.png`;
}

/** Curated product copy; this model never requests or renders a private README. */
export interface ShowcaseProject {
  slug: string;
  name: string;
  kind: ShowcaseKind;
  tagline: string;
  summary: string;
  platforms: readonly ShowcasePlatform[];
  stage: ShowcaseStage;
  stageLabel: string;
  stageNote: string;
  capabilities: readonly string[];
  source: ShowcaseSource;
  appPage?: `/apps/${string}/`;
  publicPreview?: { url: `https://${string}`; label: string };
  editions?: readonly { name: string; platforms: readonly ShowcasePlatform[]; description: string }[];
  artwork?: ShowcaseArtwork;
}

/** Small route classification table, also used by the progressively enhanced search UI. */
export const SHOWCASE_PROJECT_KINDS = {
  parkhaven: 'app',
  'capability-atlas': 'app',
  finswimla: 'website',
  'priority-board': 'website',
  'hid-observatory': 'app',
  'local-network-isolation': 'app',
  'spotlight-metadata': 'app',
  screenlight: 'experiment',
  'iot-signal-scanner': 'experiment',
  xsandiagnose: 'experiment',
  'qia-backup': 'app',
  'decision-continuity': 'website',
} as const;

export const SHOWCASE_PROJECTS: readonly ShowcaseProject[] = [
  {
    slug: 'parkhaven',
    name: 'ParkHaven',
    kind: SHOWCASE_PROJECT_KINDS['parkhaven'],
    tagline: 'Keep your parking plan close.',
    summary:
      'A parking companion for saving a place, reviewing a move-by deadline and keeping personally confirmed parking rules together.',
    platforms: ['iOS', 'macOS'],
    stage: 'preview',
    stageLabel: 'Private preview',
    stageNote:
      'Private preview. Confirm local signs and rules yourself; public distribution and reminders on a physical device are not yet verified.',
    capabilities: [
      'Save a location or landmark with an optional map pin.',
      'Record move-by deadlines and personally confirmed time-limit or sweeping rules.',
      'Review city sweeping hints and nearby meter candidates without treating missing data as permission to park.',
      'Choose optional personal reminders.',
    ],
    source: {
      availability: 'closed-source',
    },
    editions: [
      {
        name: 'Native',
        platforms: ['iOS', 'macOS'],
        description: 'SwiftUI edition with its own local parking storage.',
      },
      {
        name: 'Expo prototype',
        platforms: ['Mobile', 'Web'],
        description:
          'Related prototype with separate data and sample workflows; the editions do not automatically synchronize.',
      },
    ],
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a parked car beneath a glowing location pin, beside a calendar and reminder bell.',
      card: '/branding/parkhaven/project-card.webp',
      desktop: '/branding/parkhaven/hero-desktop.webp',
      tablet: '/branding/parkhaven/hero-tablet.webp',
      mobile: '/branding/parkhaven/hero-mobile.webp',
      share: '/branding/parkhaven/og-image.png',
    },
  },
  {
    slug: 'capability-atlas',
    name: 'Capability Atlas',
    kind: SHOWCASE_PROJECT_KINDS['capability-atlas'],
    tagline: 'Understand the capabilities in your AI workflow.',
    summary:
      'A native inventory and review workspace for assistant skills, plugins, agents and MCP configurations, with local evidence and clear source boundaries.',
    platforms: ['macOS', 'iOS'],
    stage: 'in-development',
    stageLabel: 'In development',
    stageNote:
      'Development preview. This page describes implemented workflows; public downloads and release validation are not yet available.',
    capabilities: [
      'Inspect explicitly selected sources and search the resulting local inventory.',
      'Review source evidence, capability status, versions and possible repeated copies.',
      'Build a reviewed prompt from selected capabilities.',
      'Keep a searchable, user-confirmed mobile collection with favorites and reviewed imports.',
    ],
    source: {
      availability: 'closed-source',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a compass linked to translucent cards representing layers, tools, people and capabilities.',
      card: '/branding/capability-atlas/project-card.webp',
      desktop: '/branding/capability-atlas/hero-desktop.webp',
      tablet: '/branding/capability-atlas/hero-tablet.webp',
      mobile: '/branding/capability-atlas/hero-mobile.webp',
      share: '/branding/capability-atlas/og-image.png',
    },
  },
  {
    slug: 'finswimla',
    name: 'FinSwimLA',
    kind: SHOWCASE_PROJECT_KINDS['finswimla'],
    tagline: 'A boutique swimwear storefront experience.',
    summary:
      'A responsive fashion website for FinSwimLA, with collection and product browsing, coordinated looks, saved pieces and customer-care content.',
    platforms: ['Web'],
    stage: 'preview',
    stageLabel: 'Nontransactional review',
    stageNote:
      'A nontransactional review website. Orders, payments, stock and successful newsletter delivery are not validated. Brand design by Lisa Voron.',
    capabilities: [
      'Browse product and collection presentations with responsive imagery.',
      'Explore matching pieces with separate top and bottom selections.',
      'Save product and color references in the browser.',
      'Use contained photo viewing and customer-care dialogs.',
    ],
    source: {
      availability: 'closed-source',
    },
    publicPreview: {
      url: 'https://finswimla.replit.app/',
      label: 'Open review website',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: flowing aqua, ivory and coral fabric beside sunlit pool water.',
      card: '/branding/finswimla/project-card.webp',
      desktop: '/branding/finswimla/hero-desktop.webp',
      tablet: '/branding/finswimla/hero-tablet.webp',
      mobile: '/branding/finswimla/hero-mobile.webp',
      share: '/branding/finswimla/og-image.png',
    },
  },
  {
    slug: 'priority-board',
    name: 'Priority Board',
    kind: SHOWCASE_PROJECT_KINDS['priority-board'],
    tagline: 'Review priorities before funding work.',
    summary:
      'An approval-first task-funding concept with private proposals, reviewed ranking and a clearly fictional demonstration.',
    platforms: ['Web'],
    stage: 'prototype',
    stageLabel: 'Private review prototype',
    stageNote:
      'Private review prototype with fictional people, contributions and activity. Checkout and payments are not available.',
    capabilities: [
      'Review task proposals before publication.',
      'Separate contribution ranking from attribution review.',
      'Explore search, filters and a browser-local watchlist in the synthetic demo.',
    ],
    source: {
      availability: 'closed-source',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: ordered task cards climb illuminated steps through a review gate.',
      card: '/branding/priority-board/project-card.webp',
      desktop: '/branding/priority-board/hero-desktop.webp',
      tablet: '/branding/priority-board/hero-tablet.webp',
      mobile: '/branding/priority-board/hero-mobile.webp',
      share: '/branding/priority-board/og-image.png',
    },
  },
  {
    slug: 'hid-observatory',
    name: 'HID Observatory',
    kind: SHOWCASE_PROJECT_KINDS['hid-observatory'],
    tagline: 'Inspect local device observations with their limits visible.',
    summary:
      'A native Mac workspace for HID and Bluetooth inventory, bounded observation sessions and local session history.',
    platforms: ['macOS'],
    stage: 'prototype',
    stageLabel: 'Local prototype',
    stageNote:
      'Local development build for macOS 15 or later. Observations may be incomplete; device inventory is not a verdict that a device is malicious.',
    capabilities: [
      'Inspect local device inventory and reported HID usages.',
      'Start bounded observations or explicitly controlled monitoring.',
      'Review local sessions and export their scope and checksums.',
    ],
    source: {
      availability: 'unpublished',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a keyboard surrounded by a mouse, controls and connected input devices.',
      card: '/branding/hid-observatory/project-card.webp',
      desktop: '/branding/hid-observatory/hero-desktop.webp',
      tablet: '/branding/hid-observatory/hero-tablet.webp',
      mobile: '/branding/hid-observatory/hero-mobile.webp',
      share: '/branding/hid-observatory/og-image.png',
    },
  },
  {
    slug: 'local-network-isolation',
    name: 'Local Network Isolation',
    kind: SHOWCASE_PROJECT_KINDS['local-network-isolation'],
    tagline: 'An explicit local-network traffic boundary.',
    summary:
      'An experimental menu-bar interface for requesting an on-device local-peer traffic filter and showing its activation limits.',
    platforms: ['macOS'],
    stage: 'prototype',
    stageLabel: 'Prototype',
    stageNote:
      'Prototype for macOS 13 or later. Signed installation and real-network enforcement still need validation. It does not make a Mac invisible.',
    capabilities: [
      "Request enabling or disabling the app's own network filter.",
      'Distinguish activation, approval and incomplete-enforcement states.',
      'Review a narrow local-peer and discovery-traffic policy.',
    ],
    source: {
      availability: 'unpublished',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a transparent boundary surrounds linked local devices, with a controlled gate.',
      card: '/branding/local-network-isolation/project-card.webp',
      desktop: '/branding/local-network-isolation/hero-desktop.webp',
      tablet: '/branding/local-network-isolation/hero-tablet.webp',
      mobile: '/branding/local-network-isolation/hero-mobile.webp',
      share: '/branding/local-network-isolation/og-image.png',
    },
  },
  {
    slug: 'spotlight-metadata',
    name: 'Spotlight Metadata',
    kind: SHOWCASE_PROJECT_KINDS['spotlight-metadata'],
    tagline: 'Browse metadata without losing the source context.',
    summary:
      'A local Mac metadata browser for selected files and saved collections, with search, filters, bounded previews and typed JSON export.',
    platforms: ['macOS'],
    stage: 'prototype',
    stageLabel: 'Local prototype',
    stageNote:
      'Local prototype for macOS 26 or later. Metadata does not establish whether a file still exists, where it is now, or whether activity was malicious.',
    capabilities: [
      'Collect Spotlight attributes for explicitly selected items.',
      'Search and filter saved metadata or review collections.',
      'Inspect supported previews and explicit Finder actions.',
      'Export typed metadata rows to JSON.',
    ],
    source: {
      availability: 'unpublished',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a magnifying glass over file-attribute cards beside index drawers.',
      card: '/branding/spotlight-metadata/project-card.webp',
      desktop: '/branding/spotlight-metadata/hero-desktop.webp',
      tablet: '/branding/spotlight-metadata/hero-tablet.webp',
      mobile: '/branding/spotlight-metadata/hero-mobile.webp',
      share: '/branding/spotlight-metadata/og-image.png',
    },
  },
  {
    slug: 'screenlight',
    name: 'ScreenLight',
    kind: SHOWCASE_PROJECT_KINDS['screenlight'],
    tagline: 'A visible optical data-channel experiment.',
    summary:
      'A bounded demonstrator that encodes an explicitly typed sample message as a small brightness tile and decodes an owned-camera recording offline.',
    platforms: ['macOS', 'Python CLI'],
    stage: 'prototype',
    stageLabel: 'Laboratory prototype',
    stageNote:
      'Attended laboratory prototype for consenting participants. Light modulation may cause discomfort. The channel does not provide encryption or authentication.',
    capabilities: [
      'Generate visible temporal sample transmissions.',
      'Decode recorded waveforms and check packet integrity.',
      'Plot measured signals and compare trial results.',
    ],
    source: {
      availability: 'unpublished',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a small light panel sends a visible green signal toward a camera lens.',
      card: '/branding/screenlight/project-card.webp',
      desktop: '/branding/screenlight/hero-desktop.webp',
      tablet: '/branding/screenlight/hero-tablet.webp',
      mobile: '/branding/screenlight/hero-mobile.webp',
      share: '/branding/screenlight/og-image.png',
    },
  },
  {
    slug: 'iot-signal-scanner',
    name: 'IoT Signal Scanner',
    kind: SHOWCASE_PROJECT_KINDS['iot-signal-scanner'],
    tagline: 'Separate RF activity from protocol evidence.',
    summary:
      'A receive-only survey utility for common sub-GHz bands, signal ranking and bounded protocol-identification attempts with authorized RTL-SDR equipment.',
    platforms: ['Python CLI'],
    stage: 'prototype',
    stageLabel: 'Local CLI prototype',
    stageNote:
      'Receive-only prototype for authorized equipment. A signal peak is not a device identity. It does not transmit, pair with, replay to or connect to detected devices.',
    capabilities: [
      'Preserve raw power measurements from an authorized survey.',
      'Rank candidate signals against a local noise estimate.',
      'Attempt protocol decoding and retain session manifests.',
    ],
    source: {
      availability: 'unpublished',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a survey antenna above a landscape of overlapping signal waves.',
      card: '/branding/iot-signal-scanner/project-card.webp',
      desktop: '/branding/iot-signal-scanner/hero-desktop.webp',
      tablet: '/branding/iot-signal-scanner/hero-tablet.webp',
      mobile: '/branding/iot-signal-scanner/hero-mobile.webp',
      share: '/branding/iot-signal-scanner/og-image.png',
    },
  },
  {
    slug: 'xsandiagnose',
    name: 'xsandiagnose',
    kind: SHOWCASE_PROJECT_KINDS['xsandiagnose'],
    tagline: 'Collect bounded Xsan evidence for review.',
    summary:
      'A command-line prototype that records Xsan-related observations with explicit present, absent, unavailable or review-needed states.',
    platforms: ['macOS', 'CLI'],
    stage: 'prototype',
    stageLabel: 'Local diagnostic utility',
    stageNote:
      'Local command-line prototype for macOS 14 or later. It has not been demonstrated as an enterprise SAN product.',
    capabilities: [
      'Gather bounded local-system and SAN-discovery observations.',
      'Preserve findings and limitations in JSON.',
      'Keep unavailable evidence distinct from absence.',
    ],
    source: {
      availability: 'unpublished',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a magnifying glass over three colored samples, in front of linked stacks of evidence.',
      card: '/branding/xsandiagnose/project-card.webp',
      desktop: '/branding/xsandiagnose/hero-desktop.webp',
      tablet: '/branding/xsandiagnose/hero-tablet.webp',
      mobile: '/branding/xsandiagnose/hero-mobile.webp',
      share: '/branding/xsandiagnose/og-image.png',
    },
  },
  {
    slug: 'qia-backup',
    name: 'Qia Backup',
    kind: SHOWCASE_PROJECT_KINDS['qia-backup'],
    tagline: 'Snapshot-based backups to S3.',
    summary:
      'A macOS backup app with an APFS snapshot source, explicit included folders, resumable deduplicated storage and restore comparison workflows.',
    platforms: ['macOS'],
    stage: 'in-development',
    stageLabel: 'Development app',
    stageNote:
      'Development app for macOS 12 or later. Source is available for review; a supported public release and independently verified backup and restore results are not provided here.',
    capabilities: [
      'Back up included folders from a read-only APFS snapshot.',
      'Resume confirmed uploads and deduplicate stored content.',
      'Restore records and compare backup changes.',
      'Offer optional client-side encryption.',
    ],
    source: {
      availability: 'public',
      sourceUrl: PUBLIC_SHOWCASE_SOURCES['qia-backup'],
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: a trail of translucent snapshots curves into an open vault beside a key.',
      card: '/branding/qia-backup/project-card.webp',
      desktop: '/branding/qia-backup/hero-desktop.webp',
      tablet: '/branding/qia-backup/hero-tablet.webp',
      mobile: '/branding/qia-backup/hero-mobile.webp',
      share: '/branding/qia-backup/og-image.png',
    },
  },
  {
    slug: 'decision-continuity',
    name: 'Decision Continuity',
    kind: SHOWCASE_PROJECT_KINDS['decision-continuity'],
    tagline: 'Keep the reasoning when evidence changes.',
    summary:
      'A browser-based synthetic demonstration for connecting an original decision to its evidence, tracing a changed assumption and preserving a responsible human review.',
    platforms: ['Web'],
    stage: 'prototype',
    stageLabel: 'Synthetic demonstration',
    stageNote:
      'Public demonstration with fictional scenarios and browser-local sessions. It does not authenticate reviewers or connect to live evidence sources; exported records are local review material.',
    capabilities: [
      'Preserve an original decision with its evidence, scope and linked assumptions.',
      'Compare synthetic evidence versions and trace the dependency that calls for human reassessment.',
      'Record an explicit human review and rationale while keeping earlier decision history.',
      'Keep separate sessions in the browser and export or inspect local JSON history without uploading it.',
      'Inspect a selected comparison packet between two frozen recorded perspectives.',
    ],
    source: {
      availability: 'closed-source',
    },
    publicPreview: {
      url: 'https://hideouts.io/decision-continuity/',
      label: 'Open synthetic demonstration',
    },
    artwork: {
      label: 'Promotional illustration',
      alt: 'Illustration: evidence cards follow a bridge toward a review gateway, with an alternate comparison path.',
      card: '/branding/decision-continuity/project-card.webp',
      desktop: '/branding/decision-continuity/hero-desktop.webp',
      tablet: '/branding/decision-continuity/hero-tablet.webp',
      mobile: '/branding/decision-continuity/hero-mobile.webp',
      share: '/branding/decision-continuity/og-image.png',
    },
  },
];

/** The Store edition has a dedicated product page alongside its support and privacy pages. */
export const SENSOR_DESK = {
  slug: 'sensordesk',
  name: 'SensorDesk',
  kind: 'app',
  appPage: '/apps/sensordesk/',
  tagline: 'See what changes when you start a demanding task, plug in or move closer to your router.',
  summary:
    'Follow power draw, battery temperature and Wi-Fi signal over time. Compare readings side by side and save the results on your Mac.',
  platforms: ['macOS'],
  stage: 'preview',
  stageLabel: 'Mac App Store preview',
  stageNote: 'Requires macOS 15 or later. Available readings depend on your hardware, permissions and power state.',
  capabilities: [
    'Open Mac overview to check power, battery charge and thermal state. On supported notebooks, check the lid state or test the trackpad.',
    'Choose a reading in the sidebar to see its history. In Capture insights, compare any two available numeric channels.',
    'Check Sensor coverage to see which of 22 channels your Mac reports and why a reading may be missing. Save a hardware report for comparison.',
    'Pause sampling and export your Mac history as CSV. SensorDesk keeps the latest 600 regular samples in memory until you clear history or quit.',
    'Connect supported Bluetooth or USB sensors, check a backup power supply or view motion from compatible headphones and controllers.',
    'Try the optional sound meter to see microphone input levels without saving audio. Mac monitoring works even if you decline microphone access.',
  ],
  source: { availability: 'closed-source' },
} as const satisfies ShowcaseProject;

export function showcaseHref(project: ShowcaseProject): `/projects/${string}/` | `/apps/${string}/` {
  return project.appPage ?? `/projects/${project.slug}/`;
}

export function showcaseSourceLabel(project: ShowcaseProject): string {
  const labels: Readonly<Record<ShowcaseSource['availability'], string>> = {
    public: 'Public source',
    'closed-source': 'Closed source',
    unpublished: 'Unpublished source',
  };
  return labels[project.source.availability];
}

export function showcaseApps(): readonly ShowcaseProject[] {
  return [...SHOWCASE_PROJECTS.filter((project) => project.kind === 'app'), SENSOR_DESK];
}

export function showcaseWebsites(): readonly ShowcaseProject[] {
  return SHOWCASE_PROJECTS.filter((project) => project.kind === 'website');
}

export function showcaseExperiments(): readonly ShowcaseProject[] {
  return SHOWCASE_PROJECTS.filter((project) => project.kind === 'experiment');
}

export function showcaseKindForSlug(slug: string): ShowcaseKind | null {
  const match = Object.entries(SHOWCASE_PROJECT_KINDS).find(([candidate]) => candidate === slug);
  return match ? match[1] : null;
}
