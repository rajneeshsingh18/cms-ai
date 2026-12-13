/**
 * Content for the homepage teardown (`PhoneTeardown`), top of the stack first.
 *
 * Describes a typical 2026 phone, not a specific model. Each part doubles as
 * a buyer's checklist and links to reviews through site search, so keep
 * `query` to a word that appears in the reviews.
 */
export const TEARDOWN_PART_IDS = ['display', 'frame', 'board', 'cameras', 'battery', 'coil', 'back'] as const;

export type TeardownPartId = (typeof TEARDOWN_PART_IDS)[number];

export interface TeardownPart {
  id: TeardownPartId;
  name: string;
  /** What the part does, in one sentence. */
  role: string;
  /** What reviews should test, phrased as a buyer's checklist. */
  checks: [string, string, string];
  /** Typical values for 2026 mid-range to flagship phones. */
  typical: string;
  /** Site-search query for reviews that cover this part. */
  query: string;
}

export const TEARDOWN_PARTS: readonly TeardownPart[] = [
  {
    id: 'display',
    name: 'Display',
    role: 'Cover glass over an OLED panel and touch layer: everything you see and tap.',
    checks: [
      'Peak brightness you can still read in direct sun',
      'Refresh rate, and whether it drops to 1 Hz to save battery (LTPO)',
      'Dimming method, if low-brightness flicker bothers you',
    ],
    typical: '6.1–6.9 in OLED, 120 Hz, 1,800–3,000+ nits peak',
    query: 'display',
  },
  {
    id: 'frame',
    name: 'Frame and speakers',
    role: 'The metal midframe holds everything together and carries the buttons, speakers and antenna bands.',
    checks: [
      'Dust and water rating (IP68 is the one to look for)',
      'Weight and balance in the hand',
      'Speaker volume and distortion at full blast',
    ],
    typical: 'Aluminium or titanium, IP68, 170–230 g',
    query: 'design',
  },
  {
    id: 'board',
    name: 'Logic board',
    role: 'The chipset (CPU, graphics and AI engine), memory, storage and 5G modem, stacked on one board.',
    checks: [
      'Sustained performance: how much it slows down when hot',
      'Enough RAM for apps to stay open, and fast storage',
      'How many years of software updates are promised',
    ],
    typical: '3 nm chipset, 8–16 GB RAM, 128 GB–1 TB storage',
    query: 'performance',
  },
  {
    id: 'cameras',
    name: 'Cameras',
    role: 'Separate sensors and lenses for main, ultra-wide and zoom shots, most with optical stabilisation.',
    checks: [
      'Detail and noise in low light',
      'Colours that match when you switch lenses',
      'Video stabilisation while walking',
    ],
    typical: '50 MP main with OIS, ultra-wide, 3–5× telephoto',
    query: 'camera',
  },
  {
    id: 'battery',
    name: 'Battery',
    role: 'A lithium-ion cell, more and more often silicon-carbon, that sets how long the phone lasts.',
    checks: [
      'Screen-on time in a repeatable test',
      'Charging time to 50% and to full',
      'Battery-health tools, such as an 80% charge limit',
    ],
    typical: '4,500–7,000 mAh, 25–120 W wired charging',
    query: 'battery',
  },
  {
    id: 'coil',
    name: 'Wireless charging coil',
    role: 'A flat copper coil, often ringed with magnets, that charges the phone on a pad without a cable.',
    checks: [
      'Magnetic alignment (Qi2) for chargers and car mounts',
      'Real wireless charging speed, not the box figure',
      'Reverse charging for earbuds or a watch',
    ],
    typical: 'Qi2 magnetic charging, 15–25 W',
    query: 'charging',
  },
  {
    id: 'back',
    name: 'Back panel',
    role: 'The glass or composite rear panel and camera island: what you hold, and what you pay to replace.',
    checks: [
      'Grip, and how quickly it shows fingerprints',
      'Whether the camera bump makes it wobble on a table',
      'Repair cost and spare-part availability',
    ],
    typical: 'Glass or matte composite, raised camera island',
    query: 'repair',
  },
];
