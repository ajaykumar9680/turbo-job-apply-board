export type EntitlementTier = 'free' | 'turbo';

export interface User {
  id: string;
  email: string;
  tier: EntitlementTier;
  credits: number;
}

export interface JobPost {
  id: string;
  title: string;
  company: string;
  location: string;
  sourceUrl: string;
  description?: string;
}

export type PipelineStage = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';

export interface SavedJob extends JobPost {
  userId: string;
  stage: PipelineStage;
  notes?: string;
}

export type AgentToolName =
  | 'search_jobs'
  | 'get_resume'
  | 'tailor_resume'
  | 'draft_outreach'
  | 'create_task';

export interface AgentToolCall {
  name: AgentToolName;
  input: Record<string, unknown>;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant' | 'tool';
  content: string;
  createdAt: string;
  toolCall?: AgentToolCall;
}
