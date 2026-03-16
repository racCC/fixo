import kb from '../data/knowledgeBase.json';
import { stemMatch, termInDesc } from './utils/textUtils';

interface KbEntry {
  id: string;
  category: string;
  title: string;
  keywords: string[];
  description: string;
  resolution: string;
  steps: string[];
  baseConfidence: number;
}

export interface KbSearchResult {
  found: boolean;
  matchedIssue: string | null;
  resolution: string | null;
  steps: string[] | null;
  confidence: number;
}

export function searchKnowledgeBase(
  category: string,
  keywords: string[],
  issueDescription: string
): KbSearchResult {
  const knowledgeBase = kb as KbEntry[];

  // Normalize inputs
  const descLower = issueDescription.toLowerCase();
  const descWords = descLower.split(/\W+/).filter(Boolean);
  const kwLower = keywords.map((k) => k.toLowerCase());

  // Score all entries
  const scored = knowledgeBase.map((entry) => {
    const entryKwLower = entry.keywords.map((k) => k.toLowerCase());

    // Category match bonus (strong signal)
    const categoryBonus = entry.category === category ? 0.3 : 0;

    // Keyword overlap: how many of the query keywords stem-match entry keywords
    const queryKwMatches = kwLower.filter((qk) =>
      entryKwLower.some((ek) => stemMatch(qk, ek))
    ).length;
    const queryKwScore = keywords.length > 0 ? queryKwMatches / keywords.length : 0;

    // Description overlap: how many entry keywords appear (stem-matched) in description
    const descMatches = entryKwLower.filter((ek) => termInDesc(ek, descWords)).length;
    const descScore = entryKwLower.length > 0 ? descMatches / entryKwLower.length : 0;

    // Title words stem-matched against description words
    const titleWords = entry.title.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    const titleScore =
      titleWords.filter((w) => descWords.some((dw) => stemMatch(w, dw))).length /
      Math.max(titleWords.length, 1);

    const rawScore = categoryBonus + queryKwScore * 0.35 + descScore * 0.25 + titleScore * 0.1;
    // baseConfidence adds a small quality bonus (up to +0.05) rather than dampening the score
    const confidence = Math.min(rawScore + (entry.baseConfidence - 0.5) * 0.1, 0.99);

    return { entry, confidence };
  });

  // Sort by confidence descending
  scored.sort((a, b) => b.confidence - a.confidence);

  const best = scored[0];

  // Only consider it a match if confidence is meaningful
  if (best && best.confidence >= 0.2) {
    return {
      found: true,
      matchedIssue: best.entry.title,
      resolution: best.entry.resolution,
      steps: best.entry.steps,
      confidence: parseFloat(best.confidence.toFixed(3)),
    };
  }

  return {
    found: false,
    matchedIssue: null,
    resolution: null,
    steps: null,
    confidence: 0.15,
  };
}
