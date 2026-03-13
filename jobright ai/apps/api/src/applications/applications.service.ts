import { Injectable, NotFoundException } from '@nestjs/common';
import { TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { CreateJobNoteDto } from './dto/create-job-note.dto';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListInterviewsDto } from './dto/list-interviews.dto';
import { ListTasksDto } from './dto/list-tasks.dto';
import { UpdateInterviewDto } from './dto/update-interview.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listNotes(userId: string, savedJobId: string) {
    await this.assertJobOwnership(userId, savedJobId);

    const notes = await this.prisma.jobNote.findMany({
      where: { userId, savedJobId },
      orderBy: { createdAt: 'desc' }
    });

    return notes.map((note) => ({
      id: note.id,
      body: note.body,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString()
    }));
  }

  async createNote(userId: string, input: CreateJobNoteDto) {
    await this.assertJobOwnership(userId, input.savedJobId);

    const note = await this.prisma.jobNote.create({
      data: {
        userId,
        savedJobId: input.savedJobId,
        body: input.body.trim()
      }
    });

    return {
      id: note.id,
      body: note.body,
      createdAt: note.createdAt.toISOString()
    };
  }

  async listTasks(userId: string, query: ListTasksDto) {
    const tasks = await this.prisma.jobTask.findMany({
      where: {
        userId,
        status: query.status
      },
      include: {
        savedJob: { select: { id: true, title: true, company: true } }
      },
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }, { createdAt: 'desc' }]
    });

    return tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      dueAt: task.dueAt?.toISOString() || null,
      savedJob: task.savedJob,
      createdAt: task.createdAt.toISOString()
    }));
  }

  async createTask(userId: string, input: CreateTaskDto) {
    if (input.savedJobId) {
      await this.assertJobOwnership(userId, input.savedJobId);
    }

    const task = await this.prisma.jobTask.create({
      data: {
        userId,
        savedJobId: input.savedJobId,
        title: input.title.trim(),
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        status: TaskStatus.TODO
      }
    });

    return {
      id: task.id,
      title: task.title,
      status: task.status,
      dueAt: task.dueAt?.toISOString() || null
    };
  }

  async updateTask(userId: string, taskId: string, input: UpdateTaskDto) {
    const existing = await this.prisma.jobTask.findFirst({
      where: { id: taskId, userId }
    });
    if (!existing) {
      throw new NotFoundException('Task not found');
    }

    const updated = await this.prisma.jobTask.update({
      where: { id: taskId },
      data: {
        title: input.title?.trim(),
        status: input.status,
        dueAt: input.dueAt ? new Date(input.dueAt) : undefined
      }
    });

    return {
      id: updated.id,
      title: updated.title,
      status: updated.status,
      dueAt: updated.dueAt?.toISOString() || null,
      updatedAt: updated.updatedAt.toISOString()
    };
  }

  async listInterviews(userId: string, query: ListInterviewsDto) {
    const interviews = await this.prisma.interview.findMany({
      where: {
        userId,
        savedJobId: query.savedJobId
      },
      include: {
        savedJob: { select: { id: true, title: true, company: true } }
      },
      orderBy: { scheduledAt: 'asc' }
    });

    return interviews.map((item) => ({
      id: item.id,
      interviewType: item.interviewType,
      scheduledAt: item.scheduledAt.toISOString(),
      mode: item.mode,
      notes: item.notes,
      savedJob: item.savedJob
    }));
  }

  async createInterview(userId: string, input: CreateInterviewDto) {
    await this.assertJobOwnership(userId, input.savedJobId);

    const interview = await this.prisma.interview.create({
      data: {
        userId,
        savedJobId: input.savedJobId,
        interviewType: input.interviewType,
        scheduledAt: new Date(input.scheduledAt),
        mode: input.mode,
        notes: input.notes
      }
    });

    return {
      id: interview.id,
      interviewType: interview.interviewType,
      scheduledAt: interview.scheduledAt.toISOString(),
      mode: interview.mode,
      notes: interview.notes
    };
  }

  async updateInterview(userId: string, interviewId: string, input: UpdateInterviewDto) {
    const existing = await this.prisma.interview.findFirst({
      where: { id: interviewId, userId }
    });
    if (!existing) {
      throw new NotFoundException('Interview not found');
    }

    const updated = await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        interviewType: input.interviewType,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
        mode: input.mode,
        notes: input.notes
      }
    });

    return {
      id: updated.id,
      interviewType: updated.interviewType,
      scheduledAt: updated.scheduledAt.toISOString(),
      mode: updated.mode,
      notes: updated.notes,
      updatedAt: updated.updatedAt.toISOString()
    };
  }

  private async assertJobOwnership(userId: string, savedJobId: string) {
    const found = await this.prisma.savedJob.findFirst({
      where: { id: savedJobId, userId },
      select: { id: true }
    });

    if (!found) {
      throw new NotFoundException('Saved job not found');
    }
  }
}
