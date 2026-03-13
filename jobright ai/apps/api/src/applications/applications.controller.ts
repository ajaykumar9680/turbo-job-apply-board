import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthUser } from '../common/auth-user.interface';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { ApplicationsService } from './applications.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { CreateJobNoteDto } from './dto/create-job-note.dto';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListInterviewsDto } from './dto/list-interviews.dto';
import { ListJobNotesDto } from './dto/list-job-notes.dto';
import { ListTasksDto } from './dto/list-tasks.dto';
import { UpdateInterviewDto } from './dto/update-interview.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Controller('applications')
@UseGuards(JwtAuthGuard)
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get('notes')
  listNotes(@CurrentUser() user: AuthUser, @Query() query: ListJobNotesDto) {
    return this.applications.listNotes(user.userId, query.savedJobId);
  }

  @Post('notes')
  createNote(@CurrentUser() user: AuthUser, @Body() input: CreateJobNoteDto) {
    return this.applications.createNote(user.userId, input);
  }

  @Get('tasks')
  listTasks(@CurrentUser() user: AuthUser, @Query() query: ListTasksDto) {
    return this.applications.listTasks(user.userId, query);
  }

  @Post('tasks')
  createTask(@CurrentUser() user: AuthUser, @Body() input: CreateTaskDto) {
    return this.applications.createTask(user.userId, input);
  }

  @Patch('tasks/:taskId')
  updateTask(
    @CurrentUser() user: AuthUser,
    @Param('taskId') taskId: string,
    @Body() input: UpdateTaskDto
  ) {
    return this.applications.updateTask(user.userId, taskId, input);
  }

  @Get('interviews')
  listInterviews(@CurrentUser() user: AuthUser, @Query() query: ListInterviewsDto) {
    return this.applications.listInterviews(user.userId, query);
  }

  @Post('interviews')
  createInterview(@CurrentUser() user: AuthUser, @Body() input: CreateInterviewDto) {
    return this.applications.createInterview(user.userId, input);
  }

  @Patch('interviews/:interviewId')
  updateInterview(
    @CurrentUser() user: AuthUser,
    @Param('interviewId') interviewId: string,
    @Body() input: UpdateInterviewDto
  ) {
    return this.applications.updateInterview(user.userId, interviewId, input);
  }
}
