import type { CSSProperties } from 'react';
import { getRootCategoryKey } from './categoryHierarchy';

// Two-stop gradients for the browser's glossy 3D service icons, keyed by root
// category. Subcategory ids are prefixed with their root key ("spa-facials").
const TONES: Record<string, [string, string]> = {
  electrician: ['#fcd34d', '#f97316'],
  plumber: ['#38bdf8', '#2563eb'],
  driver: ['#818cf8', '#4338ca'],
  carpenter: ['#fbbf24', '#b45309'],
  painter: ['#fb7185', '#e11d48'],
  'ac-repair': ['#22d3ee', '#0369a1'],
  'pest-control': ['#4ade80', '#047857'],
  'insta-help': ['#d8b4fe', '#9333ea'],
  spa: ['#f9a8d4', '#db2777'],
  interior: ['#5eead4', '#0f766e'],
  'home-cleaning': ['#6ee7b7', '#0891b2'],
  photography: ['#a5b4fc', '#7c3aed'],
  events: ['#fdba74', '#ec4899'],
  barber: ['#93c5fd', '#4f46e5'],
};

// Admin-created categories without a known key still get a stable, distinct colour.
const FALLBACK: [string, string][] = [['#a5b4fc', '#6366f1'], ['#f0abfc', '#c026d3'], ['#67e8f9', '#0e7490'], ['#fca5a5', '#dc2626']];

export function getServiceTone(id: string, title = ''): [string, string] {
  const key = getRootCategoryKey(id, title);
  const tone = TONES[key] || Object.entries(TONES).find(([root]) => id.startsWith(`${root}-`))?.[1];
  if (tone) return tone;
  const hash = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return FALLBACK[hash % FALLBACK.length];
}

export function serviceToneStyle(id: string, title = ''): CSSProperties {
  const [from, to] = getServiceTone(id, title);
  return { '--tone-a': from, '--tone-b': to } as CSSProperties;
}
