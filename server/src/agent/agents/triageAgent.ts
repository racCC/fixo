import OpenAI from 'openai';

// --- Types ---

export interface TriageInput {
  title: string;
  description: string;
  apiKey: string;
}

export interface TriageOutput {
  cleanTitle: string;
  category: string;
  urgency: string;
  summary: string;
  keywords: string[];
  needsClarification: boolean;
  clarifyingQuestion?: string;
}

// --- System prompt ---

const SYSTEM_PROMPT = `You are an IT support ticket triage specialist for a Managed Service Provider.

Analyze the incoming ticket and produce a structured triage result by calling the "triage_ticket" tool.

Rules:
- cleanTitle: Rewrite the title to be clear and descriptive (max 80 chars). Fix typos and vague wording.
- category: One of "network", "hardware", "software", "account", "other".
- urgency: "low" = minor annoyance, "medium" = work impacted but workaround exists, "critical" = user completely blocked or data loss risk.
- summary: One concise sentence describing the core issue.
- keywords: 3-6 specific technical keywords extracted from the ticket.
- needsClarification: Set to true ONLY if the ticket is too vague to classify meaningfully (e.g., "it doesn't work", "help me", "broken"). Most tickets with a clear subject do NOT need clarification.
- clarifyingQuestion: If needsClarification is true, provide a single focused question to ask the user.

Always call the triage_ticket tool exactly once.`;

// --- Tool definition ---

const tools: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'triage_ticket',
      description: 'Submit the structured triage result for the support ticket.',
      parameters: {
        type: 'object',
        properties: {
          cleanTitle: {
            type: 'string',
            description: 'A clean, descriptive title for the ticket (max 80 chars)',
          },
          category: {
            type: 'string',
            enum: ['network', 'hardware', 'software', 'account', 'other'],
            description: 'The primary category of the issue',
          },
          urgency: {
            type: 'string',
            enum: ['low', 'medium', 'critical'],
            description: 'The urgency level based on user impact',
          },
          summary: {
            type: 'string',
            description: 'One concise sentence summarising the core issue',
          },
          keywords: {
            type: 'array',
            items: { type: 'string' },
            description: '3-6 specific technical keywords from the ticket',
          },
          needsClarification: {
            type: 'boolean',
            description: 'True only if the ticket is too vague to classify',
          },
          clarifyingQuestion: {
            type: 'string',
            description: 'A focused question to ask the user (only when needsClarification is true)',
          },
        },
        required: ['cleanTitle', 'category', 'urgency', 'summary', 'keywords', 'needsClarification'],
      },
    },
  },
];

// --- Agent function ---

export async function runTriageAgent(input: TriageInput): Promise<TriageOutput> {
  const openai = new OpenAI({ apiKey: input.apiKey });
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `New support ticket:\n\nTitle: ${input.title}\n\nDescription: ${input.description}`,
    },
  ];

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages,
    tools,
    tool_choice: { type: 'function', function: { name: 'triage_ticket' } },
    temperature: 0.2,
  });

  const toolCall = response.choices[0]?.message?.tool_calls?.[0];
  if (!toolCall || toolCall.function.name !== 'triage_ticket') {
    throw new Error('Triage agent did not return the expected tool call.');
  }

  const args = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;

  return {
    cleanTitle: String(args.cleanTitle ?? input.title),
    category: String(args.category ?? 'other'),
    urgency: String(args.urgency ?? 'medium'),
    summary: String(args.summary ?? ''),
    keywords: Array.isArray(args.keywords) ? (args.keywords as string[]) : [],
    needsClarification: Boolean(args.needsClarification),
    clarifyingQuestion: args.clarifyingQuestion != null ? String(args.clarifyingQuestion) : undefined,
  };
}
