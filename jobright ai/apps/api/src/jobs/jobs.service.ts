import { ApplicationStage, Prisma } from '@prisma/client';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IngestJobDto } from './dto/ingest-job.dto';
import { ListJobsDto } from './dto/list-jobs.dto';
import { SeedJobsDto } from './dto/seed-jobs.dto';

export type JobSummary = {
  id: string;
  title: string;
  company: string;
  location: string;
  sourceUrl: string;
  description: string;
  source: string;
  stage: ApplicationStage;
  createdAt: string;
};

export type JobListResult = {
  items: JobSummary[];
  total: number;
  page: number;
  pageSize: number;
};

const SAMPLE_COMPANIES = ['Acme', 'Velt', 'Northlane', 'Voxel Labs', 'Aster Systems', 'Banyan'];
const SAMPLE_LOCATIONS = ['Remote', 'Austin, TX', 'Chicago, IL', 'Seattle, WA', 'New York, NY'];

@Injectable()
export class JobsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, query: ListJobsDto): Promise<JobListResult> {
    const page = query.page || 1;
    const pageSize = Math.min(query.pageSize || 20, 50);

    const where: Prisma.SavedJobWhereInput = {
      userId,
      stage: query.stage,
      company: query.company ? { contains: query.company, mode: 'insensitive' } : undefined,
      location: query.location ? { contains: query.location, mode: 'insensitive' } : undefined,
      OR: query.q
        ? [
            { title: { contains: query.q, mode: 'insensitive' } },
            { company: { contains: query.q, mode: 'insensitive' } },
            { location: { contains: query.q, mode: 'insensitive' } },
            { description: { contains: query.q, mode: 'insensitive' } }
          ]
        : undefined
    };

    const [items, total] = await Promise.all([
      this.prisma.savedJob.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.savedJob.count({ where })
    ]);

    return {
      items: items.map((job) => ({
        id: job.id,
        title: job.title,
        company: job.company ?? '',
        location: job.location ?? '',
        sourceUrl: job.sourceUrl,
        description: job.description ?? '',
        source: job.source ?? '',
        stage: job.stage,
        createdAt: job.createdAt.toISOString()
      })),
      total,
      page,
      pageSize
    };
  }

  async updateStage(userId: string, jobId: string, stage: ApplicationStage) {
    const existing = await this.prisma.savedJob.findFirst({
      where: { id: jobId, userId }
    });

    if (!existing) {
      throw new NotFoundException('Job not found');
    }

    const updated = await this.prisma.savedJob.update({
      where: { id: existing.id },
      data: { stage }
    });

    return {
      id: updated.id,
      stage: updated.stage,
      updatedAt: updated.updatedAt.toISOString()
    };
  }

  async seedForUser(userId: string, input: SeedJobsDto) {
    const roleHint = (input.roleHint || 'Software Engineer').trim();
    const count = Math.min(input.count || 8, 25);
    const jobs = [] as Array<{ id: string; title: string; sourceUrl: string }>;

    for (let idx = 1; idx <= count; idx += 1) {
      const title = `${roleHint} ${idx <= 2 ? 'II' : idx <= 4 ? 'Senior' : 'Lead'}`;
      const company = SAMPLE_COMPANIES[idx % SAMPLE_COMPANIES.length];
      const location = SAMPLE_LOCATIONS[idx % SAMPLE_LOCATIONS.length];
      const sourceUrl = `https://jobs.example.com/${slugify(company)}-${slugify(roleHint)}-${idx}`;

      const upserted = await this.prisma.savedJob.upsert({
        where: {
          userId_sourceUrl: {
            userId,
            sourceUrl
          }
        },
        update: {
          title,
          company,
          location,
          description: `We are hiring a ${roleHint} to build high impact product systems.`,
          source: 'seed'
        },
        create: {
          userId,
          title,
          company,
          location,
          sourceUrl,
          description: `We are hiring a ${roleHint} to build high impact product systems.`,
          source: 'seed',
          stage: ApplicationStage.SAVED
        }
      });

      jobs.push({ id: upserted.id, title: upserted.title, sourceUrl: upserted.sourceUrl });
    }

    return {
      seeded: jobs.length,
      jobs
    };
  }

  async ingestFromExtension(userId: string, payload: IngestJobDto) {
    const saved = await this.prisma.savedJob.upsert({
      where: {
        userId_sourceUrl: {
          userId,
          sourceUrl: payload.url
        }
      },
      update: {
        title: payload.title,
        company: payload.company,
        location: payload.location,
        description: payload.description,
        source: payload.source,
        scrapedAt: payload.scrapedAt ? new Date(payload.scrapedAt) : null
      },
      create: {
        userId,
        title: payload.title,
        company: payload.company,
        location: payload.location,
        sourceUrl: payload.url,
        description: payload.description,
        source: payload.source,
        scrapedAt: payload.scrapedAt ? new Date(payload.scrapedAt) : null,
        stage: ApplicationStage.SAVED
      }
    });

    return {
      id: saved.id,
      userId: saved.userId,
      title: saved.title,
      sourceUrl: saved.sourceUrl,
      stage: saved.stage,
      createdAt: saved.createdAt.toISOString()
    };
  }
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
