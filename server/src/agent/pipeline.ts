import { Ticket, ITicket } from '../models/Ticket';
import { Tenant } from '../models/Tenant';
import { ReviewTask } from '../models/ReviewTask';
import { FollowUp } from '../models/FollowUp';
import { runTriageAgent, TriageOutput } from './agents/triageAgent';
import { runDispatchAgent, DispatchOutput } from './agents/dispatchAgent';
import { runResolutionAgent, ResolutionOutput } from './agents/resolutionAgent';
import { runDocumentationAgent, DocumentationOutput } from './agents/documentationAgent';
import { runQaAgent, QaOutput } from './agents/qaAgent';
import { IAgentChainEntry } from '../models/Ticket';
import type { ReviewReason } from '../models/ReviewTask';

// --- Graph State ---

export interface GraphState {
  ticketId?: string;
  apiKey: string;
  input: {
    title: string;
    description: string;
    tenantId: string;
    source?: string;
  };
  triageOutput?: TriageOutput;
  dispatchOutput?: DispatchOutput;
  resolutionOutput?: ResolutionOutput;
  documentationOutput?: DocumentationOutput;
  qaOutput?: QaOutput;
  reviewRequired: boolean;
  reviewReason: string;
  followUpRequired: boolean;
  errors: string[];
  agentChain: IAgentChainEntry[];
}

// --- Public types ---

export interface PipelineInput {
  title: string;
  description: string;
  tenantId: string;
  source?: string;
}

export interface PipelineResult {
  ticket: ITicket;
  needsClarification: boolean;
  clarifyingQuestion?: string;
}

// --- Node functions ---

async function triageNode(state: GraphState): Promise<GraphState> {
  try {
    const result = await runTriageAgent({
      title: state.input.title,
      description: state.input.description,
      apiKey: state.apiKey,
    });
    state.triageOutput = result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Pipeline] Triage agent failed:', message);
    state.errors.push(`triage: ${message}`);
    state.triageOutput = {
      cleanTitle: state.input.title,
      category: 'other',
      urgency: 'medium',
      summary: state.input.description.slice(0, 200),
      keywords: [],
      needsClarification: false,
    };
  }

  state.agentChain.push({ agent: 'triage', output: state.triageOutput, executedAt: new Date() });
  return state;
}

async function dispatchNode(state: GraphState): Promise<GraphState> {
  const triage = state.triageOutput!;
  try {
    const result = await runDispatchAgent({
      category: triage.category,
      urgency: triage.urgency,
      tenantId: state.input.tenantId,
    });
    state.dispatchOutput = result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Pipeline] Dispatch agent failed:', message);
    state.errors.push(`dispatch: ${message}`);
    state.dispatchOutput = {
      reason: 'Dispatch agent encountered an error. Ticket queued for manual assignment.',
      status: 'queued',
    };
  }

  state.agentChain.push({ agent: 'dispatch', output: state.dispatchOutput, executedAt: new Date() });
  return state;
}

async function resolutionNode(state: GraphState): Promise<GraphState> {
  const triage = state.triageOutput!;
  try {
    const result = await runResolutionAgent({
      title: triage.cleanTitle,
      description: state.input.description,
      category: triage.category,
      keywords: triage.keywords,
      tenantId: state.input.tenantId,
      apiKey: state.apiKey,
    });
    state.resolutionOutput = result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Pipeline] Resolution agent failed:', message);
    state.errors.push(`resolution: ${message}`);
    state.resolutionOutput = {
      action: 'escalate',
      confidence: 0,
      reply: 'We have received your ticket and a technician will review it shortly.',
      escalationReason: 'Resolution agent failed. Manual review required.',
      reasoning: 'Resolution agent encountered an error.',
    };
  }

  state.agentChain.push({ agent: 'resolution', output: state.resolutionOutput, executedAt: new Date() });
  return state;
}

async function documentationNode(state: GraphState): Promise<GraphState> {
  const triage = state.triageOutput!;
  const resolution = state.resolutionOutput!;
  const now = new Date();

  try {
    const result = await runDocumentationAgent({
      title: triage.cleanTitle,
      description: state.input.description,
      category: triage.category,
      resolution: resolution.resolution ?? resolution.reply,
      reasoning: resolution.reasoning,
      createdAt: now,
      resolvedAt: now,
      tenantId: state.input.tenantId,
      apiKey: state.apiKey,
    });
    state.documentationOutput = result;
    state.agentChain.push({ agent: 'documentation', output: result, executedAt: new Date() });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Pipeline] Documentation agent failed:', message);
    state.errors.push(`documentation: ${message}`);
    // Non-fatal — continue without documentation
  }

  return state;
}

async function reviewNode(state: GraphState): Promise<GraphState> {
  state.reviewRequired = true;

  const confidence = state.resolutionOutput?.confidence ?? 0;
  const triage = state.triageOutput;

  if (triage?.needsClarification) {
    state.reviewReason = 'needs_clarification';
  } else if (confidence < 0.55) {
    state.reviewReason = 'low_confidence';
  } else {
    state.reviewReason = 'urgent_complaint';
  }

  return state;
}

async function qaNode(state: GraphState): Promise<GraphState> {
  const triage = state.triageOutput!;
  const resolution = state.resolutionOutput;
  const now = new Date();
  const resolvedAt = resolution?.action === 'resolve' ? now : undefined;

  try {
    const result = await runQaAgent({
      title: triage.cleanTitle,
      description: state.input.description,
      reply: resolution?.reply ?? '',
      resolution: resolution?.resolution,
      reasoning: resolution?.reasoning ?? '',
      createdAt: now,
      resolvedAt,
      apiKey: state.apiKey,
    });
    state.qaOutput = result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Pipeline] QA agent failed:', message);
    state.errors.push(`qa: ${message}`);
    state.qaOutput = {
      responseTime: 5,
      resolutionQuality: 5,
      communicationClarity: 5,
      overall: 5,
      notes: 'QA agent failed — default scores applied.',
    };
  }

  state.agentChain.push({ agent: 'qa', output: state.qaOutput, executedAt: new Date() });
  return state;
}

// --- Routing logic ---

type NodeFn = (state: GraphState) => Promise<GraphState>;

function getNextNodes(currentNode: string, state: GraphState): NodeFn[] {
  switch (currentNode) {
    case 'triage': {
      if (state.triageOutput?.needsClarification) {
        // Skip dispatch/resolution, go straight to review then QA
        return [reviewNode, qaNode];
      }
      return [dispatchNode];
    }
    case 'dispatch': {
      return [resolutionNode];
    }
    case 'resolution': {
      const confidence = state.resolutionOutput?.confidence ?? 0;
      if (confidence >= 0.68) {
        return [documentationNode, qaNode];
      } else if (confidence >= 0.55) {
        return [qaNode];
      } else {
        // Low confidence: review -> QA
        return [reviewNode, qaNode];
      }
    }
    default:
      return [];
  }
}

// --- Pipeline orchestrator ---

const FOLLOW_UP_DELAY_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function runPipeline(input: PipelineInput): Promise<PipelineResult> {
  // Resolve the OpenAI API key: prefer tenant-specific, fall back to env
  let resolvedApiKey = process.env.OPENAI_API_KEY ?? '';
  try {
    const tenant = await Tenant.findById(input.tenantId).lean();
    if (tenant?.settings?.openaiApiKey) {
      resolvedApiKey = tenant.settings.openaiApiKey;
    }
  } catch (err) {
    console.error('[Pipeline] Failed to fetch tenant for API key, using env fallback:', err);
  }

  let state: GraphState = {
    input,
    apiKey: resolvedApiKey,
    reviewRequired: false,
    reviewReason: '',
    followUpRequired: false,
    errors: [],
    agentChain: [],
  };

  // Step 1: Triage
  state = await triageNode(state);

  // Early exit for clarification — create ticket and return immediately
  if (state.triageOutput!.needsClarification) {
    // Run review node to mark review required
    state = await reviewNode(state);
    state = await qaNode(state);

    const ticket = await Ticket.create({
      tenantId: input.tenantId,
      title: state.triageOutput!.cleanTitle,
      description: input.description,
      status: 'open',
      urgency: state.triageOutput!.urgency as ITicket['urgency'],
      category: state.triageOutput!.category as ITicket['category'],
      source: (input.source ?? 'web') as ITicket['source'],
      agentChain: state.agentChain,
      confidence: 0,
      reply: state.triageOutput!.clarifyingQuestion ?? 'Could you please provide more details about the issue?',
      reasoning: 'Ticket flagged as too vague by triage agent. Awaiting clarification.',
      qaScore: state.qaOutput ? {
        responseTime: state.qaOutput.responseTime,
        resolutionQuality: state.qaOutput.resolutionQuality,
        communicationClarity: state.qaOutput.communicationClarity,
        overall: state.qaOutput.overall,
        notes: state.qaOutput.notes,
      } : undefined,
    });

    // Create review task for clarification
    try {
      await ReviewTask.create({
        tenantId: input.tenantId,
        ticketId: ticket._id,
        reason: 'needs_clarification' as ReviewReason,
        status: 'pending',
        draftResponse: state.triageOutput!.clarifyingQuestion ?? 'Could you please provide more details?',
        confidence: 0,
      });
    } catch (err) {
      console.error('[Pipeline] Failed to create review task:', err);
    }

    return {
      ticket,
      needsClarification: true,
      clarifyingQuestion: state.triageOutput!.clarifyingQuestion,
    };
  }

  // Step 2: Dispatch
  state = await dispatchNode(state);

  // Step 3: Resolution
  state = await resolutionNode(state);

  // Step 4: Conditional routing based on confidence
  const confidence = state.resolutionOutput!.confidence;
  const nextNodes = getNextNodes('resolution', state);

  for (const nodeFn of nextNodes) {
    state = await nodeFn(state);
  }

  // Determine ticket status
  const resolution = state.resolutionOutput!;
  const dispatch = state.dispatchOutput!;
  const resolvedAt = resolution.action === 'resolve' ? new Date() : undefined;

  let ticketStatus: ITicket['status'];
  if (state.reviewRequired) {
    ticketStatus = 'escalated';
  } else if (resolution.action === 'resolve') {
    ticketStatus = 'resolved';
  } else if (dispatch.status === 'queued') {
    ticketStatus = 'queued';
  } else {
    ticketStatus = 'escalated';
  }

  // Create the ticket
  const ticket = await Ticket.create({
    tenantId: input.tenantId,
    title: state.triageOutput!.cleanTitle,
    description: input.description,
    status: ticketStatus,
    urgency: state.triageOutput!.urgency as ITicket['urgency'],
    category: state.triageOutput!.category as ITicket['category'],
    assignedTo: dispatch.assignedTo ?? undefined,
    source: (input.source ?? 'web') as ITicket['source'],
    agentChain: state.agentChain,
    qaScore: state.qaOutput ? {
      responseTime: state.qaOutput.responseTime,
      resolutionQuality: state.qaOutput.resolutionQuality,
      communicationClarity: state.qaOutput.communicationClarity,
      overall: state.qaOutput.overall,
      notes: state.qaOutput.notes,
    } : undefined,
    resolution: resolution.resolution,
    escalationReason: resolution.escalationReason,
    confidence: resolution.confidence,
    reply: resolution.reply,
    reasoning: resolution.reasoning,
    matchedKbIssue: resolution.matchedKbIssue,
    resolvedAt,
  });

  state.ticketId = String(ticket._id);

  // Create ReviewTask if review is required
  if (state.reviewRequired) {
    try {
      await ReviewTask.create({
        tenantId: input.tenantId,
        ticketId: ticket._id,
        reason: state.reviewReason as ReviewReason,
        status: 'pending',
        draftResponse: resolution.reply,
        confidence: resolution.confidence,
      });
    } catch (err) {
      console.error('[Pipeline] Failed to create review task:', err);
    }
  }

  // Create FollowUp if escalated (confidence < 0.55)
  if (confidence < 0.55) {
    state.followUpRequired = true;
    try {
      await FollowUp.create({
        tenantId: input.tenantId,
        ticketId: ticket._id,
        scheduledFor: new Date(Date.now() + FOLLOW_UP_DELAY_MS),
        reason: `Low confidence resolution (${confidence.toFixed(3)}). Ticket escalated for human review.`,
        status: 'pending',
      });
    } catch (err) {
      console.error('[Pipeline] Failed to create follow-up:', err);
    }
  }

  return {
    ticket,
    needsClarification: false,
  };
}
