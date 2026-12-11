import type {Note} from '../types/note';

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

export const INITIAL_NOTES: Note[] = [
  {
    id: 'note-launch-checklist',
    title: 'Q4 Product Release Checklist',
    content: '',
    checklist: [
      {id: 'c1', text: 'Finalize onboarding copy & empty states', done: true},
      {id: 'c2', text: 'Run latency audit on search endpoint', done: true},
      {id: 'c3', text: 'Prepare changelog announcement draft', done: false},
      {id: 'c4', text: 'Verify mobile keyboard shortcut behavior', done: false},
    ],
    isChecklistMode: true,
    tags: ['release', 'product', 'q4'],
    summary: 'Core launch tasks remaining: changelog draft and mobile keyboard verification.',
    pinned: true,
    archived: false,
    createdAt: hoursAgo(36),
    updatedAt: hoursAgo(2),
    aiOrganizedAt: hoursAgo(2),
  },
  {
    id: 'note-design-principles',
    title: 'Monochrome Interface Notes',
    content:
      'Keep surfaces calm with single-pixel hairline dividers rather than heavy drop shadows. Reserve high-contrast white buttons strictly for primary save actions so scanning stays effortless.',
    checklist: [],
    isChecklistMode: false,
    tags: ['design', 'ui'],
    summary: 'Prioritize hairline borders, monochrome hierarchy, and restrained primary actions.',
    pinned: true,
    archived: false,
    createdAt: hoursAgo(72),
    updatedAt: hoursAgo(14),
    aiOrganizedAt: hoursAgo(14),
  },
  {
    id: 'note-weekly-sync',
    title: 'Tuesday Engineering Sync',
    content:
      'Agreed to keep quick capture under 100ms by saving locally first and letting AI organization run on demand. Next Tuesday we review API caching and keyboard navigation across the grid.',
    checklist: [],
    isChecklistMode: false,
    tags: ['engineering', 'meeting'],
    pinned: false,
    archived: false,
    createdAt: hoursAgo(48),
    updatedAt: hoursAgo(24),
  },
  {
    id: 'note-reading-list',
    title: 'Weekend Reading & References',
    content:
      '1. The Design of Everyday Things (Chapter 4 on constraints)\n2. Grid Systems in Graphic Design — Josef Muller-Brockmann\n3. Essay on local-first software responsiveness',
    checklist: [],
    isChecklistMode: false,
    tags: ['reading', 'reference'],
    pinned: false,
    archived: false,
    createdAt: hoursAgo(120),
    updatedAt: hoursAgo(96),
  },
  {
    id: 'note-groceries',
    title: 'Coffee & Desk Supplies',
    content: '',
    checklist: [
      {id: 'g1', text: 'Single-origin Ethiopia beans (whole)', done: false},
      {id: 'g2', text: 'A5 dot-grid refill notebook', done: false},
      {id: 'g3', text: 'USB-C braided cable 2m', done: true},
    ],
    isChecklistMode: true,
    tags: ['personal', 'errands'],
    pinned: false,
    archived: false,
    createdAt: hoursAgo(18),
    updatedAt: hoursAgo(6),
  },
];
