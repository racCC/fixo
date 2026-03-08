import OpenAI from 'openai';
import { searchKnowledgeBase } from './knowledgeBase';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are Fixo, an expert IT support ticket triage agent for a Managed Service Provider (MSP).

Your job is to analyze incoming IT support tickets through a structured ReAct (Reason + Act) loop:

STEP 1 — CLASSIFY: Call classify_ticket to determine the category and urgency.
STEP 2 — RESOLVE: Call search_knowledge_base using the classification results to find a resolution.
STEP 3 — DECIDE: Call submit_decision with your final triage decision.

Decision rules (strictly enforced):
- confidence >= 0.75 → action = "resolve" (auto-resolve with a helpful, human-like reply including the resolution steps)
- confidence < 0.75 → action = "escalate" (escalate with a clear summary and next steps)

Always call tools in exactly this order: classify_ticket → search_knowledge_base → submit_decision.
Think carefully before each step. Be concise but thorough in your reasoning.`;

const tools: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'classify_ticket',
      description:
        'STEP 1: Classify the IT support ticket by category and urgency. Call this first.',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['network', 'hardware', 'software', 'account'],
            description:
              'The primary category: network (WiFi/VPN/connectivity), hardware (BSOD/printer/monitor/slow PC), software (apps/email/install), account (password/lockout/access)',
          },
          urgency: {
            type: 'string',
            enum: ['low', 'medium', 'critical'],
            description:
              'low = minor inconvenience; medium = work impacted but workaround exists; critical = completely blocked or data loss risk',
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
        },
        required: ['category', 'urgency', 'summary', 'keywords'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_knowledge_base',
      description:
        'STEP 2: Search the knowledge base for a matching resolution. Call after classify_ticket.',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: 'The category from the classification step',
          },
          keywords: {
            type: 'array',
            items: { type: 'string' },
            description: 'Keywords from the classification step',
          },
          issue_description: {
            type: 'string',
            description: 'Combined ticket title and description for matching',
          },
        },
        required: ['category', 'keywords', 'issue_description'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'submit_decision',
      description:
        'STEP 3: Submit the final triage decision. Call last, after classifying and searching the KB.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['resolve', 'escalate'],
            description: '"resolve" if confidence >= 0.75; "escalate" if < 0.75',
          },
          reply: {
            type: 'string',
            description:
              'Friendly professional reply to the user. If resolving: acknowledge and include steps. If escalating: explain next steps and ETA.',
          },
          reasoning: {
            type: 'string',
            description:
              'Internal step-by-step reasoning: classification result, KB match, and why you resolved or escalated. 2-4 sentences.',
          },
          confidence: {
            type: 'number',
            description: 'Confidence score 0.0–1.0 that the resolution is correct for this ticket',
          },
          resolution: {
            type: 'string',
            description: 'Formatted KB resolution steps (only when action is "resolve")',
          },
          escalation_reason: {
            type: 'string',
            description: 'Why human escalation is needed (only when action is "escalate")',
          },
        },
        required: ['action', 'reply', 'reasoning', 'confidence'],
      },
    },
  },
];

interface Classification {
  category: string;
  urgency: string;
  summary: string;
  keywords: string[];
}

interface Decision {
  action: string;
  reply: string;
  reasoning: string;
  confidence: number;
  resolution?: string;
  escalation_reason?: string;
}

export interface AgentResult {
  category: string;
  urgency: string;
  summary: string;
  action: 'resolve' | 'escalate';
  reply: string;
  reasoning: string;
  confidence: number;
  resolution?: string;
  escalationReason?: string;
  matchedKbIssue?: string;
}

export async function runAgentLoop(
  title: string,
  description: string
): Promise<AgentResult> {
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `New IT support ticket received:\n\nTitle: ${title}\n\nDescription: ${description}\n\nPlease triage this ticket now, following the required 3-step sequence.`,
    },
  ];

  let classification: Classification | null = null;
  let kbMatchedIssue: string | null = null;
  let decision: Decision | null = null;

  const MAX_ITERATIONS = 10;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages,
      tools,
      tool_choice: 'auto',
      temperature: 0.2,
    });

    const choice = response.choices[0];
    if (!choice?.message) {
      throw new Error('OpenAI returned an empty response.');
    }

    const message = choice.message;
    messages.push(message as OpenAI.Chat.ChatCompletionMessageParam);

    if (!message.tool_calls || message.tool_calls.length === 0) {
      break;
    }

    let decisionSubmitted = false;

    for (const toolCall of message.tool_calls) {
      let args: Record<string, unknown>;
      try {
        args = JSON.parse(toolCall.function.arguments) as Record<string, unknown>;
      } catch {
        args = {};
      }

      let toolResult: Record<string, unknown>;

      switch (toolCall.function.name) {
        case 'classify_ticket': {
          classification = {
            category: String(args['category'] ?? ''),
            urgency: String(args['urgency'] ?? ''),
            summary: String(args['summary'] ?? ''),
            keywords: Array.isArray(args['keywords'])
              ? (args['keywords'] as string[])
              : [],
          };
          toolResult = {
            success: true,
            message:
              'Classification recorded. Now call search_knowledge_base with this category and keywords.',
            classification,
          };
          break;
        }

        case 'search_knowledge_base': {
          const searchResult = searchKnowledgeBase(
            String(args['category'] ?? ''),
            Array.isArray(args['keywords']) ? (args['keywords'] as string[]) : [],
            String(args['issue_description'] ?? '')
          );
          kbMatchedIssue = searchResult.matchedIssue;
          toolResult = {
            success: true,
            ...searchResult,
            message: searchResult.found
              ? `KB match found: "${searchResult.matchedIssue}" (confidence: ${searchResult.confidence.toFixed(2)}). Now call submit_decision.`
              : `No strong KB match found. Confidence is low (${searchResult.confidence.toFixed(2)}). Consider escalating. Now call submit_decision.`,
          };
          break;
        }

        case 'submit_decision': {
          decision = {
            action: String(args['action'] ?? 'escalate'),
            reply: String(args['reply'] ?? ''),
            reasoning: String(args['reasoning'] ?? ''),
            confidence: Number(args['confidence'] ?? 0),
            resolution: args['resolution'] != null ? String(args['resolution']) : undefined,
            escalation_reason:
              args['escalation_reason'] != null
                ? String(args['escalation_reason'])
                : undefined,
          };
          toolResult = { success: true, message: 'Decision submitted successfully.' };
          decisionSubmitted = true;
          break;
        }

        default:
          toolResult = { success: false, message: 'Unknown tool.' };
      }

      messages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: JSON.stringify(toolResult),
      });
    }

    if (decisionSubmitted) break;
  }

  if (!decision || !classification) {
    throw new Error('Agent failed to complete the triage loop within the allowed iterations.');
  }

  const confidence = Math.min(Math.max(decision.confidence, 0), 1);
  const action = decision.action === 'resolve' ? 'resolve' : 'escalate';

  return {
    category: classification.category,
    urgency: classification.urgency,
    summary: classification.summary,
    action,
    reply: decision.reply,
    reasoning: decision.reasoning,
    confidence,
    resolution: decision.resolution,
    escalationReason: decision.escalation_reason,
    matchedKbIssue: kbMatchedIssue ?? undefined,
  };
}
