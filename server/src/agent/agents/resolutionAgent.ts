import OpenAI from 'openai';
import { KnowledgeBase, IKnowledgeBase } from '../../models/KnowledgeBase';
import { searchKnowledgeBase, KbSearchResult } from '../knowledgeBase';
import { stemMatch, termInDesc } from '../utils/textUtils';
import mongoose from 'mongoose';

// --- Types ---

export interface ResolutionInput {
  title: string;
  description: string;
  category: string;
  keywords: string[];
  tenantId: string;
  apiKey: string;
}

export interface ResolutionOutput {
  action: 'resolve' | 'escalate';
  confidence: number;
  reply: string;
  resolution?: string;
  steps?: string[];
  escalationReason?: string;
  matchedKbIssue?: string;
  reasoning: string;
}

// --- Constants ---

const MAX_RESOLUTION_ATTEMPTS = 3;
const VECTOR_SIMILARITY_THRESHOLD = 0.3;
const KEYWORD_FALLBACK_THRESHOLD = 0.2;

// --- Vector search helpers ---

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;

  let dotProduct = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  const magnitude = Math.sqrt(magA) * Math.sqrt(magB);
  if (magnitude === 0) return 0;

  return dotProduct / magnitude;
}

async function generateEmbedding(openai: OpenAI, text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
  });
  return response.data[0].embedding;
}

/**
 * Searches KB using semantic vector similarity.
 * Falls back to keyword scoring if no entries have embeddings.
 */
async function searchVectorKnowledgeBase(
  category: string,
  keywords: string[],
  issueDescription: string,
  tenantId: string,
  openai: OpenAI
): Promise<KbSearchResult> {
  const entries = await KnowledgeBase.find({ tenantId }).lean<IKnowledgeBase[]>();

  if (entries.length === 0) {
    return { found: false, matchedIssue: null, resolution: null, steps: null, confidence: 0.1 };
  }

  // Check if any entries have embeddings
  const entriesWithEmbeddings = entries.filter(
    (e) => e.embedding && e.embedding.length > 0
  );

  // If no entries have embeddings, fall back to keyword scoring
  if (entriesWithEmbeddings.length === 0) {
    return searchKeywordKnowledgeBase(category, keywords, issueDescription, entries);
  }

  // Generate embedding for the ticket description
  let queryEmbedding: number[];
  try {
    queryEmbedding = await generateEmbedding(openai, issueDescription);
  } catch (err) {
    console.error('[ResolutionAgent] Failed to generate embedding, falling back to keyword search:', err);
    return searchKeywordKnowledgeBase(category, keywords, issueDescription, entries);
  }

  // Score each entry by cosine similarity
  const scored = entriesWithEmbeddings.map((entry) => {
    const similarity = cosineSimilarity(queryEmbedding, entry.embedding!);
    const categoryBonus = entry.category === category ? 0.1 : 0;
    // baseConfidence adds a small quality bonus rather than dampening the score
    const confidence = Math.min(similarity + categoryBonus + (entry.baseConfidence - 0.5) * 0.1, 0.99);
    return { entry, confidence };
  });

  scored.sort((a, b) => b.confidence - a.confidence);
  const best = scored[0];

  if (best && best.confidence >= VECTOR_SIMILARITY_THRESHOLD) {
    return {
      found: true,
      matchedIssue: best.entry.problem,
      resolution: best.entry.resolution,
      steps: best.entry.steps,
      confidence: parseFloat(best.confidence.toFixed(3)),
    };
  }

  // If vector search didn't find a strong match, try keyword search on all entries
  return searchKeywordKnowledgeBase(category, keywords, issueDescription, entries);
}

/**
 * Keyword-based KB search (backward compatible fallback).
 */
function searchKeywordKnowledgeBase(
  category: string,
  keywords: string[],
  issueDescription: string,
  entries: IKnowledgeBase[]
): KbSearchResult {
  const kwLower = keywords.map((k) => k.toLowerCase());
  const descLower = issueDescription.toLowerCase();
  const descWords = descLower.split(/\W+/).filter(Boolean);

  const scored = entries.map((entry) => {
    const entryKwLower = entry.keywords.map((k) => k.toLowerCase());

    const categoryBonus = entry.category === category ? 0.3 : 0;

    const queryKwMatches = kwLower.filter((qk) =>
      entryKwLower.some((ek) => stemMatch(qk, ek))
    ).length;
    const queryKwScore = keywords.length > 0 ? queryKwMatches / keywords.length : 0;

    const descMatches = entryKwLower.filter((ek) => termInDesc(ek, descWords)).length;
    const descScore = entryKwLower.length > 0 ? descMatches / entryKwLower.length : 0;

    const problemWords = entry.problem.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    const problemScore =
      problemWords.filter((w) => descWords.some((dw) => stemMatch(w, dw))).length /
      Math.max(problemWords.length, 1);

    const rawScore = categoryBonus + queryKwScore * 0.35 + descScore * 0.25 + problemScore * 0.1;
    // baseConfidence adds a small quality bonus (up to +0.05) rather than dampening the score
    const confidence = Math.min(rawScore + (entry.baseConfidence - 0.5) * 0.1, 0.99);

    return { entry, confidence };
  });

  scored.sort((a, b) => b.confidence - a.confidence);
  const best = scored[0];

  if (best && best.confidence >= KEYWORD_FALLBACK_THRESHOLD) {
    return {
      found: true,
      matchedIssue: best.entry.problem,
      resolution: best.entry.resolution,
      steps: best.entry.steps,
      confidence: parseFloat(best.confidence.toFixed(3)),
    };
  }

  return { found: false, matchedIssue: null, resolution: null, steps: null, confidence: 0.15 };
}

// --- Helpers ---

/**
 * Picks the better result between the static JSON KB and the MongoDB KB.
 */
function pickBestKbResult(staticResult: KbSearchResult, mongoResult: KbSearchResult): KbSearchResult {
  if (mongoResult.confidence >= staticResult.confidence) {
    return mongoResult;
  }
  return staticResult;
}

// --- Agent function ---

export async function runResolutionAgent(input: ResolutionInput): Promise<ResolutionOutput> {
  const openai = new OpenAI({ apiKey: input.apiKey });
  const issueDescription = `${input.title} ${input.description}`;

  // Search both knowledge base sources in parallel
  const [staticResult, mongoResult] = await Promise.all([
    Promise.resolve(searchKnowledgeBase(input.category, input.keywords, issueDescription)),
    searchVectorKnowledgeBase(input.category, input.keywords, issueDescription, input.tenantId, openai),
  ]);

  const bestMatch = pickBestKbResult(staticResult, mongoResult);

  // When a KB match is found, boost confidence — a known solution warrants high confidence
  let confidence = bestMatch.confidence;
  if (bestMatch.found && bestMatch.matchedIssue) {
    confidence = Math.min(0.95, Math.max(confidence, 0.75));

    // Increment useCount on the matched MongoDB KB entry (fire-and-forget)
    KnowledgeBase.findOneAndUpdate(
      { tenantId: new mongoose.Types.ObjectId(input.tenantId), problem: bestMatch.matchedIssue },
      { $inc: { useCount: 1 } }
    ).exec().catch((err) => {
      console.error('[ResolutionAgent] Failed to increment KB useCount:', err);
    });
  }

  const action: 'resolve' | 'escalate' = confidence >= 0.55 ? 'resolve' : 'escalate';

  // Build context for OpenAI to generate a human-like reply
  const kbContext = bestMatch.found
    ? `KB Match: "${bestMatch.matchedIssue}" (confidence: ${confidence})\nResolution:\n${bestMatch.resolution}\nSteps: ${(bestMatch.steps ?? []).join(', ')}`
    : 'No strong knowledge base match found.';

  const systemPrompt =
    action === 'resolve'
      ? `You are an IT support agent. A knowledge base match was found for this ticket. Write a friendly, professional reply to the user that:
1. Acknowledges their issue
2. Provides the resolution steps in a clear, numbered format
3. Offers to help further if the steps don't work

Keep the tone warm but concise. Do not mention "knowledge base" or "confidence scores" to the user.`
      : `You are an IT support agent. No strong match was found in the knowledge base for this ticket. Write a reply that:
1. Acknowledges the issue
2. Provides best-effort next steps or troubleshooting suggestions
3. Explains that a technician will review this further
4. Gives a reasonable ETA (e.g., "within 2-4 hours")

Keep the tone reassuring and professional.`;

  // Retry logic: up to MAX_RESOLUTION_ATTEMPTS attempts
  let reply: string | null = null;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_RESOLUTION_ATTEMPTS; attempt++) {
    try {
      const response = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Ticket: ${input.title}\nDescription: ${input.description}\nCategory: ${input.category}\nKeywords: ${input.keywords.join(', ')}\n\n${kbContext}`,
          },
        ],
        temperature: 0.2,
      });

      reply = response.choices[0]?.message?.content ?? null;
      if (reply) break;
    } catch (err) {
      lastError = err;
      console.error(`[ResolutionAgent] Attempt ${attempt}/${MAX_RESOLUTION_ATTEMPTS} failed:`, err);
    }
  }

  // If all attempts failed, escalate
  if (!reply) {
    console.error('[ResolutionAgent] All resolution attempts failed, escalating:', lastError);
    return {
      action: 'escalate',
      confidence: 0,
      reply: 'We have received your ticket and a technician will review it shortly.',
      escalationReason: 'Resolution agent failed after multiple attempts. Manual review required.',
      reasoning: 'Resolution agent encountered repeated errors.',
    };
  }

  const reasoning =
    `KB search confidence: ${confidence.toFixed(3)}. ` +
    (bestMatch.found
      ? `Matched issue: "${bestMatch.matchedIssue}". `
      : 'No strong KB match. ') +
    `Action: ${action}.`;

  if (action === 'resolve') {
    return {
      action,
      confidence,
      reply,
      resolution: bestMatch.resolution ?? undefined,
      steps: bestMatch.steps ?? undefined,
      matchedKbIssue: bestMatch.matchedIssue ?? undefined,
      reasoning,
    };
  }

  return {
    action,
    confidence,
    reply,
    steps: bestMatch.steps ?? undefined,
    escalationReason: `Low confidence (${confidence.toFixed(3)}) — no strong KB match found. Requires human review.`,
    matchedKbIssue: bestMatch.matchedIssue ?? undefined,
    reasoning,
  };
}
