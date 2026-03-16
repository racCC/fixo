import OpenAI from 'openai';
import { KnowledgeBase } from '../../models/KnowledgeBase';

// --- Types ---

export interface DocumentationInput {
  title: string;
  description: string;
  category: string;
  resolution: string;
  reasoning: string;
  createdAt: Date;
  resolvedAt: Date;
  tenantId: string;
  apiKey: string;
}

export interface DocumentationOutput {
  problem: string;
  rootCause: string;
  stepsToken: string[];
  resolution: string;
  timeToResolve: string;
  knowledgeBaseEntryId?: string;
}

// --- System prompt ---

const SYSTEM_PROMPT = `You are a technical documentation specialist for an IT support system.

Given a resolved support ticket, produce a structured knowledge base entry by calling the "document_resolution" tool.

Rules:
- problem: A clear, searchable description of the issue (1-2 sentences).
- rootCause: The likely root cause of the issue (1 sentence).
- steps: Numbered resolution steps that someone can follow to fix this issue again.
- resolution: A concise summary of how the issue was resolved.
- keywords: 4-8 technical keywords for future search matching.

Be precise and technical. This will be used to auto-resolve similar tickets in the future.`;

// --- Tool definition ---

const tools: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'document_resolution',
      description: 'Submit a structured documentation entry for the resolved ticket.',
      parameters: {
        type: 'object',
        properties: {
          problem: {
            type: 'string',
            description: 'Clear, searchable description of the issue',
          },
          rootCause: {
            type: 'string',
            description: 'The likely root cause of the issue',
          },
          steps: {
            type: 'array',
            items: { type: 'string' },
            description: 'Numbered resolution steps',
          },
          resolution: {
            type: 'string',
            description: 'Concise summary of how the issue was resolved',
          },
          keywords: {
            type: 'array',
            items: { type: 'string' },
            description: '4-8 technical keywords for search matching',
          },
        },
        required: ['problem', 'rootCause', 'steps', 'resolution', 'keywords'],
      },
    },
  },
];

// --- Helpers ---

function computeTimeToResolve(createdAt: Date, resolvedAt: Date): string {
  const diffMs = resolvedAt.getTime() - createdAt.getTime();
  const diffMinutes = Math.round(diffMs / 60_000);

  if (diffMinutes < 1) return 'Less than 1 minute';
  if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes === 1 ? '' : 's'}`;

  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  if (hours < 24) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours} hour${hours === 1 ? '' : 's'}`;
  }

  const days = Math.floor(hours / 24);
  const remainHours = hours % 24;
  return remainHours > 0
    ? `${days}d ${remainHours}h`
    : `${days} day${days === 1 ? '' : 's'}`;
}

// --- Agent function ---

export async function runDocumentationAgent(input: DocumentationInput): Promise<DocumentationOutput> {
  const openai = new OpenAI({ apiKey: input.apiKey });
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        `Resolved ticket:`,
        `Title: ${input.title}`,
        `Description: ${input.description}`,
        `Category: ${input.category}`,
        `Resolution: ${input.resolution}`,
        `Agent Reasoning: ${input.reasoning}`,
      ].join('\n'),
    },
  ];

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages,
    tools,
    tool_choice: { type: 'function', function: { name: 'document_resolution' } },
    temperature: 0.2,
  });

  const toolCall = response.choices[0]?.message?.tool_calls?.[0];
  if (!toolCall || toolCall.function.name !== 'document_resolution') {
    throw new Error('Documentation agent did not return the expected tool call.');
  }

  const args = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;

  const problem = String(args.problem ?? input.title);
  const rootCause = String(args.rootCause ?? 'Unknown');
  const steps = Array.isArray(args.steps) ? (args.steps as string[]) : [];
  const resolution = String(args.resolution ?? input.resolution);
  const keywords = Array.isArray(args.keywords) ? (args.keywords as string[]) : [];
  const timeToResolve = computeTimeToResolve(input.createdAt, input.resolvedAt);

  // Save to MongoDB KnowledgeBase collection, updating existing entries to avoid duplicates
  let knowledgeBaseEntryId: string | undefined;
  try {
    // Check for an existing entry with matching problem keywords and tenant
    const problemWords = problem.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const existing = problemWords.length > 0
      ? await KnowledgeBase.findOne({
          tenantId: input.tenantId,
          category: input.category,
          $or: problemWords.slice(0, 5).map((word) => ({
            problem: { $regex: word, $options: 'i' },
          })),
        })
      : null;

    if (existing) {
      // Update the existing entry and increment useCount
      existing.resolution = resolution;
      existing.rootCause = rootCause;
      existing.steps = steps;
      existing.keywords = [...new Set([...existing.keywords, ...keywords])];
      existing.useCount += 1;
      await existing.save();
      knowledgeBaseEntryId = String(existing._id);
    } else {
      const kbEntry = await KnowledgeBase.create({
        tenantId: input.tenantId,
        problem,
        rootCause,
        resolution,
        steps,
        category: input.category,
        keywords,
        useCount: 1,
        baseConfidence: 0.8,
      });
      knowledgeBaseEntryId = String(kbEntry._id);
    }
  } catch (err) {
    console.error('[DocumentationAgent] Failed to save KB entry:', err);
    // Non-fatal — return the documentation output without the KB entry ID
  }

  return {
    problem,
    rootCause,
    stepsToken: steps,
    resolution,
    timeToResolve,
    knowledgeBaseEntryId,
  };
}
