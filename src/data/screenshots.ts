/** Reviewed real UI captures, separate from the catalog's promotional illustrations. */
export interface ProjectScreenshot {
  src: `/screenshots/${string}.webp`;
  thumbnail: `/screenshots/${string}.thumb.webp`;
  width: number;
  height: number;
  title: string;
  alt: string;
  context: string;
  edition: string;
  capturedAt: `${number}-${number}-${number}` | null;
  reviewedAt: `${number}-${number}-${number}`;
}

export const PROJECT_SCREENSHOTS: Readonly<Record<string, readonly ProjectScreenshot[]>> = {
  'decision-continuity': [
    {
      src: '/screenshots/decision-continuity/decision-continuity-overview-1440.webp',
      thumbnail: '/screenshots/decision-continuity/decision-continuity-overview-1440.thumb.webp',
      width: 640,
      height: 444,
      title: 'Start with the approval',
      alt: 'Decision Continuity guided example with the original read-only approval and a four-step review walkthrough.',
      context:
        'Real browser capture of the synthetic guided example. Records stay in this browser; no live assistant or cloud account is connected.',
      edition: 'Public guided example · version not verified',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/decision-continuity/decision-continuity-comparison-1440.webp',
      thumbnail: '/screenshots/decision-continuity/decision-continuity-comparison-1440.thumb.webp',
      width: 640,
      height: 444,
      title: 'Compare the requested access',
      alt: 'Decision Continuity compares original read-only evidence with a synthetic write-access request while declared grants remain unchanged.',
      context:
        'Fictional evidence illustrates a review trigger. Requested access is separate from granted access; runtime activity is not observed.',
      edition: 'Public guided example · version not verified',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
  ],
  finswimla: [
    {
      src: '/screenshots/finswimla/finswimla-home-1440.webp',
      thumbnail: '/screenshots/finswimla/finswimla-home-1440.thumb.webp',
      width: 640,
      height: 444,
      title: 'The storefront on desktop',
      alt: 'FinSwimLA storefront with swimwear campaign photography, collection navigation and the Find your piece categories.',
      context:
        'Real capture of the public review website. Brand design by Lisa Voron. This preview does not establish ordering, payment or stock availability.',
      edition: 'Public review website · version not verified',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/finswimla/finswimla-home-390.webp',
      thumbnail: '/screenshots/finswimla/finswimla-home-390.thumb.webp',
      width: 390,
      height: 844,
      title: 'The storefront on a narrow screen',
      alt: 'FinSwimLA mobile storefront with compact navigation, campaign photography and the collection entry point.',
      context:
        'Actual 390-pixel browser viewport with reduced motion enabled. No customer account, checkout or signup data was used.',
      edition: 'Public review website · version not verified',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/finswimla/finswimla-collection-390.webp',
      thumbnail: '/screenshots/finswimla/finswimla-collection-390.thumb.webp',
      width: 390,
      height: 844,
      title: 'Browse the collection',
      alt: 'FinSwimLA mobile collection with seventeen pieces, category counts, search, filters and grid or gallery viewing.',
      context:
        'Real public review website captured after the collection loaded. Product browsing is shown; checkout, stock and payment are unverified.',
      edition: 'Public review website · version not verified',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
  ],
  'priority-board': [
    {
      src: '/screenshots/priority-board/priority-board-overview-1440.webp',
      thumbnail: '/screenshots/priority-board/priority-board-overview-1440.thumb.webp',
      width: 640,
      height: 444,
      title: 'Review the priority board',
      alt: 'Priority Board desktop demo showing fictional support totals, approved task counts, search, status filters and ranking.',
      context:
        'Real local preview with authored fictional companies, tasks and support. No payment, account or production database is connected.',
      edition: 'Local synthetic demo · development source',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/priority-board/priority-board-task-detail-1440.webp',
      thumbnail: '/screenshots/priority-board/priority-board-task-detail-1440.thumb.webp',
      width: 640,
      height: 444,
      title: 'Read a task in context',
      alt: 'Priority Board fictional task details with proposed deliverables, simulated contribution totals and a human scheduling boundary.',
      context:
        'Real local preview with authored fictional companies, tasks and support. No payment, account or production database is connected.',
      edition: 'Local synthetic demo · development source',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/priority-board/priority-board-tasks-390.webp',
      thumbnail: '/screenshots/priority-board/priority-board-tasks-390.thumb.webp',
      width: 390,
      height: 844,
      title: 'Browse approved work on mobile',
      alt: 'Priority Board narrow-screen task list with fictional company support and browser-local watchlist controls.',
      context:
        'Real local preview with authored fictional companies, tasks and support. No payment, account or production database is connected.',
      edition: 'Local synthetic demo · development source',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
  ],
  'qia-backup': [
    {
      src: '/screenshots/qia-backup/repository-dashboard.webp',
      thumbnail: '/screenshots/qia-backup/repository-dashboard.thumb.webp',
      width: 640,
      height: 408,
      title: 'The backup dashboard',
      alt: 'Existing Qia Backup repository screenshot showing a backup in progress, with destination and private paths visibly redacted.',
      context:
        'Existing redacted repository image, reviewed here. Its capture date and runtime provenance are unrecorded; the pictured in-progress backup does not establish a completed backup or restore.',
      edition: 'Repository screenshot · version 0.1.0 shown',
      capturedAt: null,
      reviewedAt: '2026-12-12',
    },
  ],
  parkhaven: [
    {
      src: '/screenshots/parkhaven/native-home.webp',
      thumbnail: '/screenshots/parkhaven/native-home.thumb.webp',
      width: 640,
      height: 474,
      title: 'Keep a parking plan in view',
      alt: 'ParkHaven native home with a visible Design preview banner, authored Oak Street parking and a sample move-by countdown.',
      context:
        'Actual native design preview with isolated sample parking. The displayed deadline is illustrative; no personal location, notification or city lookup was used.',
      edition: 'macOS development preview · 0.1.0 (build 1)',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/parkhaven/native-parking.webp',
      thumbnail: '/screenshots/parkhaven/native-parking.thumb.webp',
      width: 640,
      height: 474,
      title: 'Review personal parking details',
      alt: 'ParkHaven native parking page with a sample deadline, manual rule confirmation boundaries and an authored landmark note.',
      context:
        'Actual native preview with fictional Oak Street data. No pin or posted rule was saved; this does not demonstrate a real parking restriction or reminder delivery.',
      edition: 'macOS development preview · 0.1.0 (build 1)',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/parkhaven/expo-home.webp',
      thumbnail: '/screenshots/parkhaven/expo-home.thumb.webp',
      width: 375,
      height: 812,
      title: 'Earlier web edition',
      alt: 'Stored Thank You Rosie web interface showing personal parking, reminders and a separate sample warning flow.',
      context:
        'Existing stored capture of the older Expo/web edition, with its earlier Rosie name. Capture date is unverified; this is separate from the native ParkHaven edition and does not demonstrate phone notification delivery.',
      edition: 'Legacy Expo/web review image',
      capturedAt: null,
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/parkhaven/expo-sign-rule.webp',
      thumbnail: '/screenshots/parkhaven/expo-sign-rule.thumb.webp',
      width: 375,
      height: 812,
      title: 'Confirm a rule yourself',
      alt: 'Stored Rosie web rule-entry interface with manual sign confirmation, a reminder offset and a disabled phone-reminder switch.',
      context:
        'Existing stored capture of the older Expo/web edition, with its earlier Rosie name. Capture date is unverified; this is separate from the native ParkHaven edition and does not demonstrate phone notification delivery.',
      edition: 'Legacy Expo/web review image',
      capturedAt: null,
      reviewedAt: '2026-12-12',
    },
  ],
  'capability-atlas': [
    {
      src: '/screenshots/capability-atlas/sample-catalog.webp',
      thumbnail: '/screenshots/capability-atlas/sample-catalog.thumb.webp',
      width: 640,
      height: 401,
      title: 'Explore the sample inventory',
      alt: 'Capability Atlas native sample catalog with six fictional capabilities and an explicit no-folder-access boundary.',
      context:
        'Actual native app with bundled, read-only fictional examples. No personal folder, account, iCloud or AI provider was connected.',
      edition: 'macOS development preview · 0.1.0 (build 1)',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/capability-atlas/sample-detail.webp',
      thumbnail: '/screenshots/capability-atlas/sample-detail.thumb.webp',
      width: 640,
      height: 401,
      title: 'Inspect an example capability',
      alt: 'Capability Atlas shows the fictional Organize Notes skill, its purpose, scope and interpretation limits.',
      context:
        'Actual read-only example detail. The illustrative definition is authored sample text; no installed skill file was read or run.',
      edition: 'macOS development preview · 0.1.0 (build 1)',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
  ],
  macscope: [
    {
      src: '/screenshots/macscope/fixture-dashboard.webp',
      thumbnail: '/screenshots/macscope/fixture-dashboard.thumb.webp',
      width: 640,
      height: 481,
      title: 'Review a clearly fictional report',
      alt: 'MacScope native development fixture dashboard shows the authored device fixture and synthetic zero-valued findings.',
      context:
        'Actual local UI-test fixture with an authored report. Zero values and the displayed completion date are sample data; they do not describe this Mac’s security posture.',
      edition: 'macOS UI-test fixture · no bundle version declared',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
    {
      src: '/screenshots/macscope/fixture-preparation.webp',
      thumbnail: '/screenshots/macscope/fixture-preparation.thumb.webp',
      width: 640,
      height: 481,
      title: 'See controlled preparation',
      alt: 'MacScope native UI-test fixture shows a controlled preparation phase and unstarted instrument cards.',
      context:
        'Actual interface driven by the isolated controlled test engine. No host scan, collector, vulnerability database update or privileged operation ran; preparation was canceled after capture.',
      edition: 'macOS UI-test fixture · no bundle version declared',
      capturedAt: '2026-12-12',
      reviewedAt: '2026-12-12',
    },
  ],
};
