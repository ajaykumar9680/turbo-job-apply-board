import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PrismaService } from '../prisma/prisma.service';
import { TailoringHistoryDto } from './dto/tailoring-history.dto';
import { RunTailoringDto } from './dto/run-tailoring.dto';

const CREDITS_PER_TAILOR = 1;

@Injectable()
export class TailoringService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly config: ConfigService
  ) {}

  async run(userId: string, input: RunTailoringDto) {
    const entitlement = await this.entitlements.getForUser(userId);
    if (entitlement.usage.todayTailorRuns >= entitlement.limits.dailyTailorRuns) {
      throw new ForbiddenException('Daily tailoring limit reached for your plan');
    }

    if (entitlement.credits < CREDITS_PER_TAILOR) {
      throw new ForbiddenException('Not enough credits. Upgrade to Turbo or top up credits');
    }

    let savedJob:
      | {
          id: string;
          title: string;
          description: string | null;
          company: string | null;
          location: string | null;
        }
      | null = null;

    if (input.savedJobId) {
      savedJob = await this.prisma.savedJob.findFirst({
        where: { id: input.savedJobId, userId },
        select: { id: true, title: true, description: true, company: true, location: true }
      });
      if (!savedJob) {
        throw new NotFoundException('Saved job not found');
      }
    }

    const outputText = await this.generateTailoredText(input.resumeText, input.targetRole, savedJob);

    const [run] = await this.prisma.$transaction([
      this.prisma.tailoringRun.create({
        data: {
          userId,
          savedJobId: savedJob?.id,
          status: 'SUCCESS',
          inputResume: input.resumeText,
          targetRole: input.targetRole || savedJob?.title || null,
          outputText,
          creditsUsed: CREDITS_PER_TAILOR
        }
      }),
      this.prisma.creditLedger.create({
        data: {
          userId,
          delta: -CREDITS_PER_TAILOR,
          reason: 'tailoring_run'
        }
      })
    ]);

    return {
      id: run.id,
      outputText,
      creditsUsed: CREDITS_PER_TAILOR,
      remainingCredits: Math.max(0, entitlement.credits - CREDITS_PER_TAILOR)
    };
  }

  async history(userId: string, query: TailoringHistoryDto) {
    const page = query.page || 1;
    const pageSize = Math.min(query.pageSize || 10, 50);

    const [runs, total] = await Promise.all([
      this.prisma.tailoringRun.findMany({
        where: { userId },
        include: {
          savedJob: {
            select: { id: true, title: true, company: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.tailoringRun.count({ where: { userId } })
    ]);

    return {
      items: runs.map((run) => ({
        id: run.id,
        targetRole: run.targetRole,
        outputText: run.outputText,
        creditsUsed: run.creditsUsed,
        createdAt: run.createdAt.toISOString(),
        savedJob: run.savedJob
      })),
      total,
      page,
      pageSize
    };
  }

  private async generateTailoredText(
    resumeText: string,
    targetRole?: string,
    savedJob?: { title: string; description: string | null; company: string | null; location: string | null } | null
  ) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    if (!apiKey) {
      return this.mockTailoring(resumeText, targetRole, savedJob);
    }

    const model = this.config.get<string>('OPENAI_MODEL') || 'gpt-4.1-mini';
    const role = targetRole || savedJob?.title || 'target role';
    const jobContext = savedJob
      ? `Job: ${savedJob.title} at ${savedJob.company || 'Unknown company'} (${savedJob.location || 'unspecified'})\nDescription: ${savedJob.description || 'No description provided.'}`
      : 'No job description supplied.';

    const prompt = [
      'Rewrite the resume for better fit and output in three sections:',
      '1) Summary (4 lines max)',
      '2) Top 6 bullet improvements',
      '3) Missing keywords checklist',
      '',
      `Target role: ${role}`,
      jobContext,
      '',
      'Resume input:',
      resumeText
    ].join('\n');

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
            content: 'You are an expert resume strategist. Keep output concise and action-oriented.'
          },
          {
            role: 'user',
            content: prompt
          }
        ]
      })
    });

    const data = (await response.json()) as {
      output_text?: string;
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(data?.error?.message || 'Tailoring request failed');
    }

    return data.output_text || 'No tailored output was generated.';
  }

  private mockTailoring(
    resumeText: string,
    targetRole?: string,
    savedJob?: { title: string; description: string | null; company: string | null } | null
  ) {
    const lines = resumeText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 5);

    return [
      `Summary: Position yourself for ${targetRole || savedJob?.title || 'the selected role'} with stronger quantified impact language.`,
      'Top bullet improvements:',
      ...lines.map((line, idx) => `${idx + 1}. ${line} -> add one metric + one business outcome.`),
      'Missing keywords checklist:',
      '- Ownership, cross-functional execution, measurable product impact, stakeholder communication.'
    ].join('\n');
  }
}
