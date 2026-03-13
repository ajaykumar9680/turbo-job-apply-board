import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { ChatDto } from './dto/chat.dto';

@Injectable()
export class AgentService {
  constructor(
    private readonly config: ConfigService,
    private readonly entitlements: EntitlementsService
  ) {}

  async chat(userId: string, input: ChatDto) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      return {
        mode: 'mock',
        reply: this.buildMockReply(input.message, input.context)
      };
    }

    const model = this.config.get<string>('OPENAI_MODEL') || 'gpt-4.1-mini';
    const entitlement = await this.entitlements.getForUser(userId);
    const systemPrompt = [
      'You are a concise job-search copilot.',
      'Focus on practical actions and measurable outcomes.',
      `User tier: ${entitlement.tier}.`
    ].join(' ');

    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: input.context
              ? `Context:\n${input.context}\n\nQuestion:\n${input.message}`
              : input.message
          }
        ]
      })
    });

    const data = (await response.json()) as {
      output_text?: string;
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(data?.error?.message || 'Agent request failed');
    }

    return {
      mode: 'openai',
      reply: data.output_text || 'I could not produce a response right now.'
    };
  }

  private buildMockReply(message: string, context?: string) {
    const normalized = message.toLowerCase();
    if (normalized.includes('resume')) {
      return 'Resume focus: quantify impact, mirror keywords from target role, and keep each bullet to one metric + one outcome.';
    }
    if (normalized.includes('cover letter')) {
      return 'Cover letter draft plan: hook in 2 lines, 3 role-fit bullets, and one close about execution speed in first 90 days.';
    }
    return [
      'Action plan:',
      `1) Clarify target role from your question: "${message.slice(0, 90)}"`,
      '2) Pull 3 matching jobs and compare requirements.',
      '3) Tailor resume summary and top 5 bullets before applying.',
      context ? `Context used: ${context.slice(0, 90)}` : 'Add context (resume snippet or job description) for stronger output.'
    ].join('\n');
  }
}
