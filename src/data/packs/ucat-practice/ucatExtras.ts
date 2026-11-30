import type { PracticeLevel } from '../../../lib/practiceDifficulty';
import ucatBankRaw from './ucat_bank.json';

export type UcatSubtest = 'VR' | 'DM' | 'QR' | 'SJT';

export interface UcatChart {
  type: 'table' | 'bar' | 'line';
  title: string;
  labels: string[];
  series: { name: string; values: number[] }[];
}

export interface UcatVenn {
  sets: string[];
  regions: Record<string, number>;
}

export interface UcatBankQuestion {
  id: string;
  subtest: UcatSubtest;
  subtype: string;
  format:
    | 'single-choice'
    | 'true-false-cant-tell'
    | 'yes-no-5'
    | 'appropriateness'
    | 'importance'
    | 'most-least';
  difficulty: PracticeLevel;
  targetSeconds: number;
  trapTag: string;
  groupTitle?: string;
  stimulus?: string;
  chart?: UcatChart;
  venn?: UcatVenn;
  stem: string;
  statements?: string[];
  options: string[];
  answer: number | number[];
  maxMarks?: number;
  explanation: string;
}

export interface UcatBankPack {
  schemaVersion: number;
  exam: string;
  totalQuestions: number;
  subtests: Record<UcatSubtest, { label: string; targetSeconds: number }>;
  mistakeReasons: { id: string; label: string }[];
  questions: UcatBankQuestion[];
}

export const UCAT_BANK = ucatBankRaw as UcatBankPack;

export const UCAT_SUBTEST_META: Record<
  UcatSubtest,
  { label: string; short: string; targetSeconds: number; mockQs: number; mockMins: number }
> = {
  VR: { label: 'Verbal Reasoning', short: 'VR', targetSeconds: 30, mockQs: 44, mockMins: 22 },
  DM: { label: 'Decision Making', short: 'DM', targetSeconds: 63, mockQs: 35, mockMins: 37 },
  QR: { label: 'Quantitative Reasoning', short: 'QR', targetSeconds: 43, mockQs: 36, mockMins: 26 },
  SJT: { label: 'Situational Judgement', short: 'SJT', targetSeconds: 23, mockQs: 69, mockMins: 26 },
};

/* ── Official 2026 UK UCAT Cohort Deciles (42,359 tests, 900–2700 scale) ──── */
export const UCAT_2026_DECILES = [
  { decile: 1, total: 1590, VR: 500, DM: 520, QR: 530 },
  { decile: 2, total: 1700, VR: 540, DM: 560, QR: 580 },
  { decile: 3, total: 1780, VR: 560, DM: 590, QR: 600 },
  { decile: 4, total: 1850, VR: 580, DM: 620, QR: 640 },
  { decile: 5, total: 1920, VR: 600, DM: 640, QR: 670 },
  { decile: 6, total: 1980, VR: 620, DM: 670, QR: 700 },
  { decile: 7, total: 2050, VR: 640, DM: 690, QR: 730 },
  { decile: 8, total: 2140, VR: 670, DM: 710, QR: 780 },
  { decile: 9, total: 2250, VR: 710, DM: 760, QR: 820 },
] as const;

export function estimateUcatScaledSubtest(rawMarks: number, maxMarks: number): number {
  if (maxMarks <= 0) return 300;
  const pct = Math.min(1, Math.max(0, rawMarks / maxMarks));
  return Math.round((300 + pct * 600) / 10) * 10;
}

export function describeUcat2026Decile(totalCognitive: number): string {
  if (totalCognitive >= 2250) return 'Top 10% (9th decile, ≥2250)';
  if (totalCognitive >= 2140) return 'Top 20% (8th decile, 2140–2240)';
  if (totalCognitive >= 2050) return 'Top 30% (7th decile, 2050–2130)';
  if (totalCognitive >= 1980) return '6th–7th decile (1980–2040)';
  if (totalCognitive >= 1920) return 'Above median (5th decile, ≥1920)';
  if (totalCognitive >= 1850) return '4th–5th decile (1850–1910)';
  if (totalCognitive >= 1700) return '2nd–4th decile (1700–1840)';
  return 'Below 2nd decile (<1700)';
}

export function estimateSjtBand(pct: number): string {
  if (pct >= 0.8) return 'Est. Band 1';
  if (pct >= 0.65) return 'Est. Band 2';
  if (pct >= 0.5) return 'Est. Band 3';
  return 'Est. Band 4';
}

/* ── Pearson VUE Official Keyboard Shortcuts ──────────────────────────────── */
export const UCAT_SHORTCUTS = [
  { key: 'Alt + N', action: 'Next question (never move hand to click Next)' },
  { key: 'Alt + P', action: 'Previous question' },
  { key: 'Alt + F', action: 'Flag / unflag current question for review' },
  { key: 'Alt + C', action: 'Open / close on-screen basic calculator (QR & DM)' },
  { key: '0–9, +, −, *, /', action: 'Type directly into the calculator with the number pad' },
  { key: 'Enter / =', action: 'Evaluate current calculator expression' },
  { key: 'Backspace / Esc', action: 'Clear entry / reset calculator (ON/C)' },
  { key: 'M+, M−, MRC', action: 'Store intermediate multi-step QR results without writing down' },
] as const;

/* ── High-Frequency UCAT Trap Taxonomy ────────────────────────────────────── */
export interface UcatTrap {
  id: string;
  subtest: UcatSubtest;
  name: string;
  pattern: string;
  counterMove: string;
}

export const UCAT_TRAP_TAXONOMY: UcatTrap[] = [
  {
    id: 'vr-outside',
    subtest: 'VR',
    name: 'Outside-Knowledge Bleed',
    pattern: 'A statement is factually true in real life (e.g., medical facts or history) but never stated in the passage.',
    counterMove: 'Treat the passage as a closed universe. If the exact link is missing, select Can’t Tell.',
  },
  {
    id: 'vr-extreme',
    subtest: 'VR',
    name: 'Extreme Qualifier Swap',
    pattern: 'Passage says "several", "often", or "typically"; statement upgrades it to "all", "always", "solely", or "every".',
    counterMove: 'Scan the stem for extreme words first — one counterexample in the text flips True to False or Can’t Tell.',
  },
  {
    id: 'vr-reverse-cause',
    subtest: 'VR',
    name: 'Correlation Upgraded to Causation',
    pattern: 'Text notes two trends happened together; stem claims one directly caused the other.',
    counterMove: 'Check for causal verbs ("led to", "caused", "prompted"). Without explicit causation, choose Can’t Tell.',
  },
  {
    id: 'dm-quantifier',
    subtest: 'DM',
    name: '“Some” ≠ “Some Not” & “Most” > 50%',
    pattern: 'Treating "some A are B" as proving "some A are not B", or forgetting that two "most" subsets must overlap.',
    counterMove: 'In UCAT logic: Some = ≥1 (possibly all); Most = strictly >50%; Only A are B means B → A (not A → B).',
  },
  {
    id: 'dm-converse',
    subtest: 'DM',
    name: 'Arrow Reversal (Converse Fallacy)',
    pattern: 'From "All X are Y", concluding "All Y are X" or "No non-X is Y".',
    counterMove: 'Draw quick arrows on your whiteboard: X → Y only guarantees its contrapositive (not-Y → not-X).',
  },
  {
    id: 'dm-strongest-arg',
    subtest: 'DM',
    name: 'Picking Personal Opinion over Direct Scope',
    pattern: 'Choosing an argument you personally agree with even though it misses the exact group or policy in the question.',
    counterMove: 'Strongest arguments match the exact scope, give a concrete mechanism/evidence, and avoid extreme assumptions.',
  },
  {
    id: 'qr-base',
    subtest: 'QR',
    name: 'Wrong Denominator in % Change',
    pattern: 'Dividing by the New value instead of the Original value, or dividing DNA count by Completed instead of Total Booked.',
    counterMove: 'Underline the word after "of" or "than" — that quantity is always the denominator.',
  },
  {
    id: 'qr-decimal-time',
    subtest: 'QR',
    name: 'Decimal Time Misconversion',
    pattern: 'Reading 4.3 minutes as 4 min 30 sec instead of 4 min 18 sec (0.3 × 60 = 18).',
    counterMove: 'Always multiply the fractional part of hours or minutes by 60 immediately.',
  },
  {
    id: 'qr-unweighted',
    subtest: 'QR',
    name: 'Unweighted Mean Trap',
    pattern: 'Averaging unit costs or speeds directly when group sizes/volumes differ.',
    counterMove: 'Compute (Total Sum of Value × Weight) ÷ (Total Weight), and use M+ on the calculator.',
  },
  {
    id: 'qr-sunk-time',
    subtest: 'QR',
    name: 'Refusing to Triage a 90-Second Table',
    pattern: 'Spending 2+ minutes on a 5-step tax table while leaving 4 easy single-step questions unanswered at the end.',
    counterMove: 'If you have no clear 2-step setup within 20 seconds: Guess, Alt+F to Flag, Alt+N to move on.',
  },
  {
    id: 'sjt-hierarchy',
    subtest: 'SJT',
    name: 'Deferring to Hierarchy Over Patient Safety',
    pattern: 'Staying silent when a senior skips hand hygiene or makes a prescribing error out of fear of sign-off.',
    counterMove: 'Patient safety always outranks hierarchy. Intervene politely and immediately, then escalate if needed.',
  },
  {
    id: 'sjt-public-shame',
    subtest: 'SJT',
    name: 'Over-Escalating or Publicly Shaming',
    pattern: 'Reprimanding a colleague in front of patients or reporting directly to the GMC before a local private conversation.',
    counterMove: 'Match proportionality: immediate harm → stop now; non-urgent colleague issue → speak privately first, then escalate locally.',
  },
];

/* ── VR Speed Reading & Keyword Scanning Trainer Passages ─────────────────── */
export interface VrTrainerPassage {
  id: string;
  title: string;
  category: string;
  text: string;
  scanTargets: { prompt: string; answer: string; options: string[] }[];
  comprehension: { stem: string; options: string[]; answer: number; explanation: string }[];
}

export const VR_SPEED_TRAINER_PASSAGES: VrTrainerPassage[] = [
  {
    id: 'vr-tr-1',
    title: 'Acoustic Monitoring of Coral Reefs',
    category: 'Marine Ecology',
    text:
      'Healthy coral reefs are among the loudest habitats in the shallow ocean, alive with the crackle of snapping shrimp and the low grunts of damselfish. Marine acousticians discovered in 2019 that juvenile fish larvae drifting in open water use this biological soundscape to steer back toward thriving reefs up to two kilometres away. Degraded reefs bleached by heatwaves fall eerily quiet, creating a feedback loop: fewer larvae settle, and grazing herbivores that keep algae in check fail to return. In a six-week field trial on Australia’s Great Barrier Reef, researchers anchored underwater loudspeakers on thirty-three dead coral patches and replayed recordings from healthy sites. Patches enhanced with acoustic enrichment attracted twice as many juvenile damselfish as silent control patches, and those fish remained after playback stopped. Lead author Tim Gordon stressed that loudspeakers do not rebuild coral skeletons or cool warming water, but can accelerate natural recovery once water quality and temperatures stabilise.',
    scanTargets: [
      {
        prompt: 'How many dead coral patches received underwater loudspeakers in the Great Barrier Reef trial?',
        answer: '33',
        options: ['19', '26', '33', '42'],
      },
      {
        prompt: 'From how far away can drifting fish larvae use reef soundscapes to navigate?',
        answer: 'Up to 2 km',
        options: ['Up to 500 m', 'Up to 2 km', 'Up to 6 km', 'Up to 12 km'],
      },
    ],
    comprehension: [
      {
        stem: 'According to the passage, acoustic enrichment alone can cool warming ocean water and rebuild coral skeletons.',
        options: ['True', 'False', "Can't Tell"],
        answer: 1,
        explanation: 'Tim Gordon explicitly stressed that loudspeakers do NOT rebuild coral skeletons or cool warming water.',
      },
      {
        stem: 'Juvenile damselfish attracted to acoustically enriched patches immediately swam away once playback ended.',
        options: ['True', 'False', "Can't Tell"],
        answer: 1,
        explanation: 'The passage states that those fish remained after playback stopped.',
      },
    ],
  },
  {
    id: 'vr-tr-2',
    title: 'The 1894 London Cabmen’s Shelter Fund',
    category: 'Social History',
    text:
      'Victorian hansom-cab drivers in London were legally forbidden from leaving their horses unattended at cab ranks, forcing them to endure freezing winter rain for twelve-hour shifts. If a driver stepped into a public house for a hot meal, they risked both a police fine and the temptation of alcohol. In 1875, journalist George Armstrong launched the Cabmen’s Shelter Fund to erect compact green timber huts directly beside busy ranks. By 1894, forty-seven shelters operated across central London, each strictly capped at the footprint of a horse and cart so they would not obstruct street traffic. Inside, an attendant cooked simple meals for up to twelve drivers at a time, while gambling, swearing, and alcohol remained prohibited. Thirteen of the original Grade II-listed green huts still stand today, serving licensed black-cab drivers from Temple Place to Kensington Road, though only drivers holding a valid taxi badge may sit inside.',
    scanTargets: [
      {
        prompt: 'How many cabmen’s shelters were operating across central London by 1894?',
        answer: '47',
        options: ['13', '35', '47', '61'],
      },
      {
        prompt: 'What was the maximum seating capacity inside each timber shelter?',
        answer: '12 drivers',
        options: ['6 drivers', '12 drivers', '18 drivers', '24 drivers'],
      },
    ],
    comprehension: [
      {
        stem: 'Members of the general public are permitted to sit inside the thirteen surviving shelters alongside black-cab drivers.',
        options: ['True', 'False', "Can't Tell"],
        answer: 1,
        explanation: 'The final sentence specifies that only drivers holding a valid taxi badge may sit inside.',
      },
      {
        stem: 'George Armstrong founded the Cabmen’s Shelter Fund after serving as a hansom-cab driver himself.',
        options: ['True', 'False', "Can't Tell"],
        answer: 2,
        explanation: 'The text identifies Armstrong as a journalist but never states whether he had previously driven a cab.',
      },
    ],
  },
  {
    id: 'vr-tr-3',
    title: 'Phase-Change Materials in Cold-Chain Vaccines',
    category: 'Biomedical Engineering',
    text:
      'Transporting temperature-sensitive vaccines across rural clinics without reliable grid electricity has long depended on ice-lined cooler boxes. Yet ordinary water ice melts at 0°C, creating an acute hazard: vaccines such as hepatitis B and pentavalent formulations lose potency permanently if accidentally frozen below 2°C. Engineers increasingly replace water ice with paraffin-based phase-change materials (PCMs) tuned to melt at precisely 4.5°C. Because a PCM absorbs large amounts of latent heat while transitioning from solid to liquid at its fixed melting point, an insulated carrier can hold its interior between 2°C and 8°C for up to ninety-six hours in 40°C ambient heat without a single battery. Field trials in rural Ghana cut freeze-damage events by 88% compared with conditioned ice packs, though procurement teams note that PCM packs weigh roughly 15% more per litre and cost three times as much upfront before multi-year reuse narrows the gap.',
    scanTargets: [
      {
        prompt: 'At what exact temperature are the paraffin-based PCMs tuned to melt?',
        answer: '4.5°C',
        options: ['0°C', '2.0°C', '4.5°C', '8.0°C'],
      },
      {
        prompt: 'By what percentage did PCM carriers cut freeze-damage events in the Ghana field trials?',
        answer: '88%',
        options: ['15%', '40%', '88%', '96%'],
      },
    ],
    comprehension: [
      {
        stem: 'Hepatitis B vaccines retain full potency if temporarily frozen below 2°C and then thawed.',
        options: ['True', 'False', "Can't Tell"],
        answer: 1,
        explanation: 'The passage states hepatitis B and pentavalent formulations lose potency permanently if frozen below 2°C.',
      },
      {
        stem: 'PCM packs have a lower initial purchase price than conditioned water-ice packs.',
        options: ['True', 'False', "Can't Tell"],
        answer: 1,
        explanation: 'The final sentence says PCM packs cost three times as much upfront.',
      },
    ],
  },
];

/* ── DM Rapid Syllogism Arrow Trainer Items ───────────────────────────────── */
export interface DmSyllogismFlash {
  id: string;
  premises: string;
  conclusion: string;
  follows: boolean;
  rule: string;
  explanation: string;
}

export const DM_SYLLOGISM_FLASHES: DmSyllogismFlash[] = [
  {
    id: 'syl-1',
    premises: 'All surgeons in Ward 4 are left-handed. Some left-handed staff in Ward 4 wear glasses.',
    conclusion: 'Some surgeons in Ward 4 wear glasses.',
    follows: false,
    rule: 'Undistributed Middle',
    explanation: 'The left-handed staff who wear glasses might all be non-surgeons (e.g., nurses).',
  },
  {
    id: 'syl-2',
    premises: 'Every sterile tray is sealed in blue wrap. No object sealed in blue wrap is stored on Shelf C.',
    conclusion: 'No sterile tray is stored on Shelf C.',
    follows: true,
    rule: 'Transitive Exclusion (A → B → not-C)',
    explanation: 'Sterile tray → blue wrap → not Shelf C. Therefore zero sterile trays are on Shelf C.',
  },
  {
    id: 'syl-3',
    premises: 'Most of the 30 journals in the rack are peer-reviewed. Most of the 30 journals are open-access.',
    conclusion: 'At least one peer-reviewed journal in the rack is open-access.',
    follows: true,
    rule: 'Most (>50%) Pigeonhole Overlap',
    explanation: 'Each subset has ≥16 of 30 journals; 16 + 16 = 32 > 30, forcing an overlap of at least 2.',
  },
  {
    id: 'syl-4',
    premises: 'Some ambulance crews arrived before 08:00.',
    conclusion: 'Some ambulance crews did not arrive before 08:00.',
    follows: false,
    rule: 'Some ≠ Some Not',
    explanation: 'In UCAT logic, "some" means "at least one, possibly all". It never proves "some not".',
  },
  {
    id: 'syl-5',
    premises: 'Only staff with Level 2 clearance may enter the pharmacy vault. Dr Patel does not have Level 2 clearance.',
    conclusion: 'Dr Patel may not enter the pharmacy vault.',
    follows: true,
    rule: 'Only-If Contrapositive',
    explanation: 'Enter vault → Level 2 clearance. Lacking Level 2 clearance means Dr Patel cannot enter.',
  },
  {
    id: 'syl-6',
    premises: 'Only staff with Level 2 clearance may enter the pharmacy vault. Nurse Owen has Level 2 clearance.',
    conclusion: 'Nurse Owen is guaranteed entry to the pharmacy vault.',
    follows: false,
    rule: 'Only-If Reversal Trap',
    explanation: 'Level 2 clearance is necessary, not necessarily sufficient (e.g., a keycard or shift authorisation may also be required).',
  },
  {
    id: 'syl-7',
    premises: 'All oak desks in the library were donated in 1995. Some desks in Room 3 were not donated in 1995.',
    conclusion: 'Some desks in Room 3 are not oak desks.',
    follows: true,
    rule: 'Contrapositive with Existential',
    explanation: 'Oak → donated 1995, so not-donated-1995 → not-oak. Those desks in Room 3 cannot be oak.',
  },
  {
    id: 'syl-8',
    premises: 'No mammal is cold-blooded. All whales are mammals. Some sea creatures are whales.',
    conclusion: 'Some sea creatures are not cold-blooded.',
    follows: true,
    rule: 'Chain + Exclusion',
    explanation: 'Some sea creatures are whales → mammals → not cold-blooded.',
  },
  {
    id: 'syl-9',
    premises: 'All electric buses in the city are painted green. Bus 42 is painted green.',
    conclusion: 'Bus 42 is an electric bus.',
    follows: false,
    rule: 'Converse Fallacy (Affirming Consequent)',
    explanation: 'Diesel or hybrid buses could also be painted green.',
  },
  {
    id: 'syl-10',
    premises: 'Fewer than half of the clinic patients live in Zone 1. All patients in the walking group live in Zone 1.',
    conclusion: 'More than half of the clinic patients are not in the walking group.',
    follows: true,
    rule: 'Subset Bound',
    explanation: 'Walking group ⊆ Zone 1 (<50%), so non-walking-group > 50%.',
  },
];

/* ── DM Visual SVG Venn Rapid Trainer Items ───────────────────────────────── */
export interface DmVennFlash {
  id: string;
  title: string;
  venn: UcatVenn;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export const DM_VENN_FLASHES: DmVennFlash[] = [
  {
    id: 'venn-tr-1',
    title: 'Medical Electives (75 Students)',
    venn: {
      sets: ['Cardiology', 'Neurology'],
      regions: { C: 26, N: 19, 'C∩N': 14, Neither: 16 },
    },
    question: 'How many students chose Cardiology in total?',
    options: ['26', '33', '40', '59'],
    answer: 2,
    explanation: 'Total Cardiology = (C only) + (C∩N) = 26 + 14 = 40.',
  },
  {
    id: 'venn-tr-2',
    title: 'Ward Shift Certifications (100 Nurses)',
    venn: {
      sets: ['ICU', 'Paeds', 'Trauma'],
      regions: { I: 15, P: 18, T: 12, 'I∩P': 9, 'I∩T': 7, 'P∩T': 6, 'I∩P∩T': 5, Neither: 28 },
    },
    question: 'How many nurses hold EXACTLY TWO certifications?',
    options: ['22', '27', '32', '45'],
    answer: 0,
    explanation: 'Exactly two = (I∩P) + (I∩T) + (P∩T) = 9 + 7 + 6 = 22 (exclude the centre 5 who hold all three).',
  },
  {
    id: 'venn-tr-3',
    title: 'Ward Shift Certifications (100 Nurses)',
    venn: {
      sets: ['ICU', 'Paeds', 'Trauma'],
      regions: { I: 15, P: 18, T: 12, 'I∩P': 9, 'I∩T': 7, 'P∩T': 6, 'I∩P∩T': 5, Neither: 28 },
    },
    question: 'How many nurses are certified in Trauma but NOT ICU?',
    options: ['12', '18', '19', '24'],
    answer: 1,
    explanation: 'Trauma excluding ICU = (T only) + (P∩T only) = 12 + 6 = 18.',
  },
  {
    id: 'venn-tr-4',
    title: 'Lab Safety Badges (60 Researchers)',
    venn: {
      sets: ['Laser', 'Biohazard'],
      regions: { L: 17, B: 21, 'L∩B': 12, Neither: 10 },
    },
    question: 'How many researchers hold AT MOST ONE badge?',
    options: ['38', '48', '50', '60'],
    answer: 1,
    explanation: 'At most one = Total − Both = 60 − 12 = 48 (includes L only 17 + B only 21 + Neither 10).',
  },
  {
    id: 'venn-tr-5',
    title: 'Clinic Symptoms (90 Patients)',
    venn: {
      sets: ['Fever', 'Cough', 'Fatigue'],
      regions: { Fe: 10, C: 14, Fa: 16, 'Fe∩C': 8, 'Fe∩Fa': 6, 'C∩Fa': 11, 'Fe∩C∩Fa': 9, Neither: 16 },
    },
    question: 'How many patients reported BOTH Fever and Fatigue (with or without Cough)?',
    options: ['6', '15', '23', '25'],
    answer: 1,
    explanation: 'Fever ∩ Fatigue = (Fe∩Fa only) + (Fe∩C∩Fa) = 6 + 9 = 15.',
  },
];
