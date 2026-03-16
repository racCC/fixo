import OpenAI from 'openai';

// --- Types ---

export interface QaInput {
  title: string;
  description: string;
  reply: string;
  resolution?: string;
  reasoning: string;
  createdAt: Date;
  resolvedAt?: Date;
  apiKey: string;
}

export interface QaOutput {
  responseTime: number;
  resolutionQuality: number;
  communicationClarity: number;
  overall: number;
  notes: string;
}

// --- System prompt ---

const SYSTEM_PROMPT = `You are a quality assurance reviewer for an IT support system.

Review the complete ticket interaction and score it by calling the "score_ticket" tool.

Scoring criteria (each 1-10):
- responseTime: How quickly was the ticket addressed? Consider the time between creation and resolution. 10 = instant/seconds, 7 = minutes, 5 = under an hour, 3 = hours, 1 = very slow/never.
- resolutionQuality: How correct, complete, and actionable is the resolution? 10 = perfect match with clear steps, 5 = partially helpful, 1 = wrong or missing.
- communicationClarity: How clear, professional, and user-friendly is the reply? 10 = excellent tone and clarity, 5 = acceptable, 1 = confusing or unprofessional.

Also provide brief QA notes highlighting strengths and areas for improvement.

Always call the score_ticket tool exactly once.`;

// --- Tool definition ---

const tools: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'score_ticket',
      description: 'Submit QA scores for the support ticket interaction.',
      parameters: {
        type: 'object',
        properties: {
          responseTime: {
            type: 'number',
            description: 'Score 1-10 for how quickly the ticket was addressed',
          },
          resolutionQuality: {
            type: 'number',
            description: 'Score 1-10 for quality and correctness of the resolution',
          },
          communicationClarity: {
            type: 'number',
            description: 'Score 1-10 for clarity and professionalism of the reply',
          },
          notes: {
            type: 'string',
            description: 'Brief QA notes: strengths and areas for improvement',
          },
        },
        required: ['responseTime', 'resolutionQuality', 'communicationClarity', 'notes'],
      },
    },
  },
];

// --- Helpers ---

function clampScore(value: unknown): number {
  const num = Number(value);
  if (isNaN(num)) return 5;
  return Math.min(10, Math.max(1, Math.round(num)));
}

function formatTimeDiff(createdAt: Date, resolvedAt?: Date): string {
  if (!resolvedAt) return 'Not yet resolved';
  const diffMs = resolvedAt.getTime() - createdAt.getTime();
  const diffSeconds = Math.round(diffMs / 1000);
  if (diffSeconds < 60) return `${diffSeconds} seconds`;
  const diffMinutes = Math.round(diffMs / 60_000);
  if (diffMinutes < 60) return `${diffMinutes} minutes`;
  const hours = Math.floor(diffMinutes / 60);
  return `${hours}h ${diffMinutes % 60}m`;
}

// --- Agent function ---

export async function runQaAgent(input: QaInput): Promise<QaOutput> {
  const openai = new OpenAI({ apiKey: input.apiKey });
  const timeDiff = formatTimeDiff(input.createdAt, input.resolvedAt);

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: [
        `Ticket review:`,
        `Title: ${input.title}`,
        `Description: ${input.description}`,
        `Time to handle: ${timeDiff}`,
        ``,
        `Agent Reply to User:`,
        input.reply,
        ``,
        input.resolution ? `Resolution Steps:\n${input.resolution}` : 'No resolution provided (escalated).',
        ``,
        `Agent Reasoning:`,
        input.reasoning,
      ].join('\n'),
    },
  ];

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages,
    tools,
    tool_choice: { type: 'function', function: { name: 'score_ticket' } },
    temperature: 0.2,
  });

  const toolCall = response.choices[0]?.message?.tool_calls?.[0];
  if (!toolCall || toolCall.function.name !== 'score_ticket') {
    throw new Error('QA agent did not return the expected tool call.');
  }

  const args = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;

  const responseTime = clampScore(args.responseTime);
  const resolutionQuality = clampScore(args.resolutionQuality);
  const communicationClarity = clampScore(args.communicationClarity);
  const overall = parseFloat(((responseTime + resolutionQuality + communicationClarity) / 3).toFixed(1));

  return {
    responseTime,
    resolutionQuality,
    communicationClarity,
    overall,
    notes: String(args.notes ?? ''),
  };
}
