import {
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ArrayContains, DataSource, FindOptionsWhere, In, Repository } from 'typeorm';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CoreResponse } from 'src/common/dto/response/success.response';
import { UserPayload } from 'src/common/types/user-payload';
import { uuidList } from 'src/common/zod/uuid-list.zod';
import { buildWhere, timestampFilterShape } from 'src/common/zod/list.zod';
import { isChairmanOrFc, isClubOwner, isInClub } from 'src/common/utils/role';
import { BudgetPlan } from '../budget-plan/entities/budget-plan.entity';
import { BudgetPlanStatus } from '../budget-plan/enums/budget-plan-status.enum';
import { Event } from '../event/entities/event.entity';
import { Occurrence } from '../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../occurrence/enums/occurrence.enum';
import { User } from '../user/entities/user.entity';
import { timeString } from '../event/dtos/requests/create-event.dto';
import {
  CancellationRequest,
  CancellationStatus,
  Milestone,
  Task,
  TaskPriority,
  TaskStatus,
  Thread,
  ThreadComment,
} from './session-workspace.entities';

/**
 * Event operation, per session: milestones + tasks, threads + comments, cancellation requests.
 *
 * Read: members of the event's club, Chairman / FC, once the plan is run (OPERATING / CLOSED)
 * and the date is a scheduled session.
 * Write: milestones / tasks by members of the club; threads / comments by anyone who can read;
 * a cancellation is asked by the club owner and decided by Chairman / FC.
 */

const OPERABLE = [BudgetPlanStatus.OPERATING, BudgetPlanStatus.CLOSED];
const SESSION_STATUSES = [OccurrenceStatus.SCHEDULED, OccurrenceStatus.COMPLETED, OccurrenceStatus.CANCELLED];

type SessionContext = { occurrence: Occurrence; event: Event; plan: BudgetPlan; member: boolean };

// ─── access ──────────────────────────────────────────────────────────────────

@Injectable()
export class SessionAccess {
  constructor(
    @InjectRepository(Occurrence) private readonly occurrenceRepository: Repository<Occurrence>,
    @InjectRepository(Event) private readonly eventRepository: Repository<Event>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
  ) {}

  async get(occurrenceId: string, user: UserPayload): Promise<SessionContext> {
    const occurrence = await this.occurrenceRepository.findOneBy({ id: occurrenceId });
    const event = occurrence && (await this.eventRepository.findOneBy({ id: occurrence.eventId }));
    const plan = event && (await this.planRepository.findOneBy({ id: event.budgetPlanId }));
    const member = Boolean(plan && isInClub(user) && user.clubId === plan.clubId);
    if (
      !occurrence ||
      !event ||
      !plan ||
      !OPERABLE.includes(plan.status) ||
      !SESSION_STATUSES.includes(occurrence.status) ||
      !(member || isChairmanOrFc(user))
    ) {
      throw new NotFoundException('Session not found');
    }
    return { occurrence, event, plan, member };
  }

  /** The session's club members do the work; the board only reads. */
  async getWorkable(occurrenceId: string, user: UserPayload): Promise<SessionContext> {
    const ctx = await this.get(occurrenceId, user);
    if (!ctx.member) throw new ForbiddenException('Only members of the club can change this session');
    return ctx;
  }

  /** Readable ones among the given session ids (each checked like get()). */
  async readableIds(occurrenceIds: string[], user: UserPayload): Promise<string[]> {
    const ok: string[] = [];
    for (const id of new Set(occurrenceIds)) {
      try {
        await this.get(id, user);
        ok.push(id);
      } catch {
        /* not readable: left out */
      }
    }
    return ok;
  }

  /** Assignees must belong to the session's club. */
  async checkAssignees(userIds: string[], clubId: string): Promise<void> {
    if (!userIds.length) return;
    const found = await this.userRepository.count({ where: { id: In(userIds), clubId } });
    if (found !== new Set(userIds).size) throw new UnprocessableEntityException('Assignees must be members of the club');
  }
}

// ─── milestones ──────────────────────────────────────────────────────────────

const milestoneListSchema = z.object({
  ids: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  title: z.string().optional(),
  deadlineTime: z.string().optional(),
  location: z.string().optional(),
  sortOrder: z.coerce.number().int().optional(),
  createdBy: uuidList.optional(),
  ...timestampFilterShape,
});
class MilestoneListDto extends createZodDto(milestoneListSchema) {}
const milestoneFields = {
  title: z.string().trim().min(1).max(200),
  deadlineTime: timeString.nullish(),
  location: z.string().trim().max(200).nullish(),
  sortOrder: z.number().int().optional(),
};
const createMilestoneSchema = z.object({ occurrenceId: z.uuid(), ...milestoneFields });
class CreateMilestoneDto extends createZodDto(createMilestoneSchema) {}
const patchMilestoneSchema = z.object(milestoneFields).partial();
class PatchMilestoneDto extends createZodDto(patchMilestoneSchema) {}

// ─── tasks ───────────────────────────────────────────────────────────────────

const taskListSchema = z.object({
  ids: uuidList.optional(),
  milestoneId: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  priority: z.enum(TaskPriority).optional(),
  status: z.enum(TaskStatus).optional(),
  /** tasks that have this person among their assignees */
  assigneeId: z.uuid().optional(),
  sortOrder: z.coerce.number().int().optional(),
  createdBy: uuidList.optional(),
  ...timestampFilterShape,
});
class TaskListDto extends createZodDto(taskListSchema) {}
const taskFields = {
  milestoneId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullish(),
  priority: z.enum(TaskPriority).default(TaskPriority.MEDIUM),
  status: z.enum(TaskStatus).default(TaskStatus.TODO),
  assigneeIds: z.array(z.uuid()).max(20).default([]),
  sortOrder: z.number().int().optional(),
};
const createTaskSchema = z.object(taskFields);
class CreateTaskDto extends createZodDto(createTaskSchema) {}
const patchTaskSchema = z
  .object({
    milestoneId: z.uuid(),
    title: taskFields.title,
    description: taskFields.description,
    priority: z.enum(TaskPriority),
    status: z.enum(TaskStatus),
    assigneeIds: z.array(z.uuid()).max(20),
    sortOrder: z.number().int(),
  })
  .partial();
class PatchTaskDto extends createZodDto(patchTaskSchema) {}

// ─── threads ─────────────────────────────────────────────────────────────────

const threadListSchema = z.object({
  ids: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  title: z.string().optional(),
  body: z.string().optional(),
  createdBy: uuidList.optional(),
  commentCount: z.coerce.number().int().optional(),
  lastActivityAt: z.iso.datetime({ offset: true }).optional(),
  ...timestampFilterShape,
});
class ThreadListDto extends createZodDto(threadListSchema) {}
const createThreadSchema = z.object({
  occurrenceId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().max(5000).nullish(),
});
class CreateThreadDto extends createZodDto(createThreadSchema) {}

const commentListSchema = z.object({
  ids: uuidList.optional(),
  threadId: uuidList.optional(),
  parentId: uuidList.optional(),
  replyToId: uuidList.optional(),
  authorId: uuidList.optional(),
  body: z.string().optional(),
  ...timestampFilterShape,
});
class CommentListDto extends createZodDto(commentListSchema) {}
const createCommentSchema = z.object({
  threadId: z.uuid(),
  body: z.string().trim().min(1).max(5000),
  /** the comment answered, at any level: the reply is filed under its top comment */
  replyToId: z.uuid().nullish(),
});
class CreateCommentDto extends createZodDto(createCommentSchema) {}

// ─── cancellation requests ───────────────────────────────────────────────────

const cancellationListSchema = z.object({
  ids: uuidList.optional(),
  occurrenceId: uuidList.optional(),
  reason: z.string().optional(),
  status: z.enum(CancellationStatus).optional(),
  requestedBy: uuidList.optional(),
  decidedBy: uuidList.optional(),
  decidedAt: z.iso.datetime({ offset: true }).optional(),
  decisionNote: z.string().optional(),
  ...timestampFilterShape,
});
class CancellationListDto extends createZodDto(cancellationListSchema) {}
const createCancellationSchema = z.object({ occurrenceId: z.uuid(), reason: z.string().trim().min(1).max(1000) });
class CreateCancellationDto extends createZodDto(createCancellationSchema) {}
const decideCancellationSchema = z.object({
  status: z.enum([CancellationStatus.APPROVED, CancellationStatus.REJECTED]),
  decisionNote: z.string().trim().max(1000).nullish(),
});
class DecideCancellationDto extends createZodDto(decideCancellationSchema) {}

// ─── service ─────────────────────────────────────────────────────────────────

@Injectable()
export class SessionWorkspaceService {
  constructor(
    private readonly access: SessionAccess,
    private readonly dataSource: DataSource,
    @InjectRepository(Milestone) private readonly milestoneRepository: Repository<Milestone>,
    @InjectRepository(Task) private readonly taskRepository: Repository<Task>,
    @InjectRepository(Thread) private readonly threadRepository: Repository<Thread>,
    @InjectRepository(ThreadComment) private readonly commentRepository: Repository<ThreadComment>,
    @InjectRepository(CancellationRequest) private readonly cancellationRepository: Repository<CancellationRequest>,
  ) {}

  /** Child lists need a parent session (rule 4); the access scope is applied last. */
  private async scopeToSessions<T extends { occurrenceId: string }>(
    where: FindOptionsWhere<T>,
    occurrenceIds: string[] | undefined,
    rowsByIds: () => Promise<T[]>,
    user: UserPayload,
  ): Promise<void> {
    const wanted = occurrenceIds ?? [...new Set((await rowsByIds()).map((r) => r.occurrenceId))];
    (where as Record<string, unknown>).occurrenceId = In(await this.access.readableIds(wanted, user));
  }

  private requireParent(present: boolean, names: string): void {
    if (!present) throw new UnprocessableEntityException(`${names} is required`);
  }

  // milestones
  async listMilestones(query: z.infer<typeof milestoneListSchema>, user: UserPayload): Promise<Milestone[]> {
    this.requireParent(Boolean(query.occurrenceId || query.ids), 'occurrenceId or ids');
    const where = buildWhere<Milestone>(query, {
      idLists: ['createdBy'],
      equals: ['title', 'deadlineTime', 'location', 'sortOrder'],
    });
    await this.scopeToSessions(where, query.occurrenceId, () => this.milestoneRepository.findBy({ id: In(query.ids!) }), user);
    return this.milestoneRepository.find({ where, order: { sortOrder: 'ASC', deadlineTime: 'ASC', createdAt: 'ASC' } });
  }

  async createMilestone(body: z.infer<typeof createMilestoneSchema>, user: UserPayload): Promise<Milestone> {
    await this.access.getWorkable(body.occurrenceId, user);
    const sortOrder = body.sortOrder ?? (await this.milestoneRepository.count({ where: { occurrenceId: body.occurrenceId } }));
    return this.milestoneRepository.save(
      this.milestoneRepository.create({
        occurrenceId: body.occurrenceId,
        title: body.title,
        deadlineTime: body.deadlineTime ?? null,
        location: body.location ?? null,
        sortOrder,
        createdBy: user.userId,
      }),
    );
  }

  async updateMilestone(id: string, body: z.infer<typeof patchMilestoneSchema>, user: UserPayload): Promise<Milestone> {
    const milestone = await this.milestoneRepository.findOneBy({ id });
    if (!milestone) throw new NotFoundException('Milestone not found');
    await this.access.getWorkable(milestone.occurrenceId, user);
    for (const [key, value] of Object.entries(body)) if (value !== undefined) (milestone as any)[key] = value;
    return this.milestoneRepository.save(milestone);
  }

  async removeMilestone(id: string, user: UserPayload): Promise<void> {
    const milestone = await this.milestoneRepository.findOneBy({ id });
    if (!milestone) throw new NotFoundException('Milestone not found');
    await this.access.getWorkable(milestone.occurrenceId, user);
    await this.milestoneRepository.delete({ id }); // its tasks go with it (ON DELETE CASCADE)
  }

  // tasks
  async listTasks(query: z.infer<typeof taskListSchema>, user: UserPayload): Promise<Task[]> {
    this.requireParent(Boolean(query.occurrenceId || query.milestoneId || query.ids), 'occurrenceId, milestoneId or ids');
    const where = buildWhere<Task>(query, {
      idLists: ['milestoneId', 'createdBy'],
      equals: ['title', 'description', 'priority', 'status', 'sortOrder'],
    });
    if (query.assigneeId) where.assigneeIds = ArrayContains([query.assigneeId]);
    await this.scopeToSessions(
      where,
      query.occurrenceId,
      () => this.taskRepository.find({ where: query.ids ? { id: In(query.ids) } : { milestoneId: In(query.milestoneId!) } }),
      user,
    );
    return this.taskRepository.find({ where, order: { sortOrder: 'ASC', createdAt: 'ASC' } });
  }

  async createTask(body: z.infer<typeof createTaskSchema>, user: UserPayload): Promise<Task> {
    const milestone = await this.milestoneRepository.findOneBy({ id: body.milestoneId });
    if (!milestone) throw new NotFoundException('Milestone not found');
    const { plan } = await this.access.getWorkable(milestone.occurrenceId, user);
    await this.access.checkAssignees(body.assigneeIds, plan.clubId);
    const sortOrder = body.sortOrder ?? (await this.taskRepository.count({ where: { milestoneId: milestone.id } }));
    return this.taskRepository.save(
      this.taskRepository.create({
        milestoneId: milestone.id,
        occurrenceId: milestone.occurrenceId,
        title: body.title,
        description: body.description ?? null,
        priority: body.priority,
        status: body.status,
        assigneeIds: [...new Set(body.assigneeIds)],
        sortOrder,
        createdBy: user.userId,
      }),
    );
  }

  async updateTask(id: string, body: z.infer<typeof patchTaskSchema>, user: UserPayload): Promise<Task> {
    const task = await this.taskRepository.findOneBy({ id });
    if (!task) throw new NotFoundException('Task not found');
    const { plan } = await this.access.getWorkable(task.occurrenceId, user);
    if (body.milestoneId && body.milestoneId !== task.milestoneId) {
      const target = await this.milestoneRepository.findOneBy({ id: body.milestoneId });
      if (!target || target.occurrenceId !== task.occurrenceId) {
        throw new UnprocessableEntityException('The milestone must belong to the same session');
      }
    }
    if (body.assigneeIds) await this.access.checkAssignees(body.assigneeIds, plan.clubId);
    for (const [key, value] of Object.entries(body)) if (value !== undefined) (task as any)[key] = value;
    if (body.assigneeIds) task.assigneeIds = [...new Set(body.assigneeIds)];
    return this.taskRepository.save(task);
  }

  async removeTask(id: string, user: UserPayload): Promise<void> {
    const task = await this.taskRepository.findOneBy({ id });
    if (!task) throw new NotFoundException('Task not found');
    await this.access.getWorkable(task.occurrenceId, user);
    await this.taskRepository.delete({ id });
  }

  // threads
  async listThreads(query: z.infer<typeof threadListSchema>, user: UserPayload): Promise<Thread[]> {
    this.requireParent(Boolean(query.occurrenceId || query.ids), 'occurrenceId or ids');
    const where = buildWhere<Thread>(query, { idLists: ['createdBy'], equals: ['title', 'body', 'commentCount'] });
    if (query.lastActivityAt) where.lastActivityAt = new Date(query.lastActivityAt);
    await this.scopeToSessions(where, query.occurrenceId, () => this.threadRepository.findBy({ id: In(query.ids!) }), user);
    return this.threadRepository.find({ where, order: { lastActivityAt: 'DESC' } });
  }

  async createThread(body: z.infer<typeof createThreadSchema>, user: UserPayload): Promise<Thread> {
    await this.access.get(body.occurrenceId, user);
    return this.threadRepository.save(
      this.threadRepository.create({
        occurrenceId: body.occurrenceId,
        title: body.title,
        body: body.body ?? null,
        createdBy: user.userId,
        lastActivityAt: new Date(),
      }),
    );
  }

  async removeThread(id: string, user: UserPayload): Promise<void> {
    const thread = await this.threadRepository.findOneBy({ id });
    if (!thread) throw new NotFoundException('Thread not found');
    await this.access.get(thread.occurrenceId, user);
    if (thread.createdBy !== user.userId) throw new ForbiddenException('Only the author can delete this thread');
    await this.threadRepository.delete({ id });
  }

  async listComments(query: z.infer<typeof commentListSchema>, user: UserPayload): Promise<ThreadComment[]> {
    this.requireParent(Boolean(query.threadId || query.ids), 'threadId or ids');
    const where = buildWhere<ThreadComment>(query, {
      idLists: ['parentId', 'replyToId', 'authorId'],
      equals: ['body'],
    });
    const threadIds = query.threadId ?? [...new Set((await this.commentRepository.findBy({ id: In(query.ids!) })).map((c) => c.threadId))];
    const threads = threadIds.length ? await this.threadRepository.findBy({ id: In(threadIds) }) : [];
    const readable = new Set(await this.access.readableIds(threads.map((t) => t.occurrenceId), user));
    where.threadId = In(threads.filter((t) => readable.has(t.occurrenceId)).map((t) => t.id));
    return this.commentRepository.find({ where, order: { createdAt: 'ASC' } });
  }

  async createComment(body: z.infer<typeof createCommentSchema>, user: UserPayload): Promise<ThreadComment> {
    const thread = await this.threadRepository.findOneBy({ id: body.threadId });
    if (!thread) throw new NotFoundException('Thread not found');
    await this.access.get(thread.occurrenceId, user);
    let parentId: string | null = null;
    if (body.replyToId) {
      const target = await this.commentRepository.findOneBy({ id: body.replyToId });
      if (!target || target.threadId !== thread.id) throw new UnprocessableEntityException('replyToId is not in this thread');
      parentId = target.parentId ?? target.id; // one level only
    }
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(ThreadComment);
      const comment = await repo.save(
        repo.create({ threadId: thread.id, parentId, replyToId: body.replyToId ?? null, authorId: user.userId, body: body.body }),
      );
      await manager.getRepository(Thread).increment({ id: thread.id }, 'commentCount', 1);
      await manager.getRepository(Thread).update({ id: thread.id }, { lastActivityAt: comment.createdAt });
      return comment;
    });
  }

  async removeComment(id: string, user: UserPayload): Promise<void> {
    const comment = await this.commentRepository.findOneBy({ id });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorId !== user.userId) throw new ForbiddenException('Only the author can delete this comment');
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(ThreadComment);
      const removed = 1 + (comment.parentId ? 0 : await repo.count({ where: { parentId: comment.id } }));
      await repo.delete({ id }); // replies go with a top comment (ON DELETE CASCADE)
      await manager.getRepository(Thread).decrement({ id: comment.threadId }, 'commentCount', removed);
    });
  }

  // cancellation requests
  async listCancellations(query: z.infer<typeof cancellationListSchema>, user: UserPayload): Promise<CancellationRequest[]> {
    this.requireParent(Boolean(query.occurrenceId || query.ids), 'occurrenceId or ids');
    const where = buildWhere<CancellationRequest>(query, {
      idLists: ['requestedBy', 'decidedBy'],
      equals: ['reason', 'status', 'decisionNote'],
    });
    if (query.decidedAt) where.decidedAt = new Date(query.decidedAt);
    await this.scopeToSessions(where, query.occurrenceId, () => this.cancellationRepository.findBy({ id: In(query.ids!) }), user);
    return this.cancellationRepository.find({ where, order: { createdAt: 'DESC' } });
  }

  async requestCancellation(body: z.infer<typeof createCancellationSchema>, user: UserPayload): Promise<CancellationRequest> {
    const { occurrence, member } = await this.access.get(body.occurrenceId, user);
    if (!member || !isClubOwner(user)) throw new ForbiddenException('Only the club owner can ask to cancel a session');
    if (occurrence.status !== OccurrenceStatus.SCHEDULED) throw new ConflictException('Only a scheduled session can be cancelled');
    if (await this.cancellationRepository.exists({ where: { occurrenceId: occurrence.id, status: CancellationStatus.PENDING } })) {
      throw new ConflictException('A cancellation request is already waiting');
    }
    return this.cancellationRepository.save(
      this.cancellationRepository.create({ occurrenceId: occurrence.id, reason: body.reason, requestedBy: user.userId }),
    );
  }

  async withdrawCancellation(id: string, user: UserPayload): Promise<void> {
    const request = await this.cancellationRepository.findOneBy({ id });
    if (!request) throw new NotFoundException('Cancellation request not found');
    const { member } = await this.access.get(request.occurrenceId, user);
    if (!member || !isClubOwner(user)) throw new ForbiddenException('Only the club owner can withdraw the request');
    if (request.status !== CancellationStatus.PENDING) throw new ConflictException('The request was already decided');
    await this.cancellationRepository.delete({ id });
  }

  async decideCancellation(id: string, body: z.infer<typeof decideCancellationSchema>, user: UserPayload): Promise<CancellationRequest> {
    if (!isChairmanOrFc(user)) throw new ForbiddenException('Only the Chairman or FC can decide');
    const request = await this.cancellationRepository.findOneBy({ id });
    if (!request) throw new NotFoundException('Cancellation request not found');
    const { occurrence } = await this.access.get(request.occurrenceId, user);
    if (request.status !== CancellationStatus.PENDING) throw new ConflictException('The request was already decided');
    return this.dataSource.transaction(async (manager) => {
      request.status = body.status;
      request.decisionNote = body.decisionNote ?? null;
      request.decidedBy = user.userId;
      request.decidedAt = new Date();
      if (body.status === CancellationStatus.APPROVED) {
        await manager
          .getRepository(Occurrence)
          .update({ id: occurrence.id }, { status: OccurrenceStatus.CANCELLED, note: request.reason.slice(0, 255) });
      }
      return manager.getRepository(CancellationRequest).save(request);
    });
  }
}

// ─── controllers ─────────────────────────────────────────────────────────────

@Controller('milestones')
export class MilestoneController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: MilestoneListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get milestone list successfully', data: { milestones: await this.service.listMilestones(query, user) } };
  }

  @Post()
  async create(@Body() body: CreateMilestoneDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create milestone successfully', data: { milestone: await this.service.createMilestone(body, user) } };
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: PatchMilestoneDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Update milestone successfully', data: { milestone: await this.service.updateMilestone(id, body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.removeMilestone(id, user);
  }
}

@Controller('tasks')
export class TaskController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: TaskListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get task list successfully', data: { tasks: await this.service.listTasks(query, user) } };
  }

  @Post()
  async create(@Body() body: CreateTaskDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create task successfully', data: { task: await this.service.createTask(body, user) } };
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: PatchTaskDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Update task successfully', data: { task: await this.service.updateTask(id, body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.removeTask(id, user);
  }
}

@Controller('threads')
export class ThreadController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: ThreadListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get thread list successfully', data: { threads: await this.service.listThreads(query, user) } };
  }

  @Post()
  async create(@Body() body: CreateThreadDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create thread successfully', data: { thread: await this.service.createThread(body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.removeThread(id, user);
  }
}

@Controller('thread-comments')
export class ThreadCommentController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: CommentListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Get comment list successfully', data: { comments: await this.service.listComments(query, user) } };
  }

  @Post()
  async create(@Body() body: CreateCommentDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return { message: 'Create comment successfully', data: { comment: await this.service.createComment(body, user) } };
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.removeComment(id, user);
  }
}

@Controller('cancellation-requests')
export class CancellationRequestController {
  constructor(private readonly service: SessionWorkspaceService) {}

  @Get()
  async list(@Query() query: CancellationListDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Get cancellation request list successfully',
      data: { cancellationRequests: await this.service.listCancellations(query, user) },
    };
  }

  @Post()
  async create(@Body() body: CreateCancellationDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Request cancellation successfully',
      data: { cancellationRequest: await this.service.requestCancellation(body, user) },
    };
  }

  /** Chairman / FC: APPROVED cancels the session, REJECTED keeps it. */
  @Patch(':id')
  async decide(@Param('id', ParseUUIDPipe) id: string, @Body() body: DecideCancellationDto, @CurrentUser() user: UserPayload): Promise<CoreResponse> {
    return {
      message: 'Decide cancellation successfully',
      data: { cancellationRequest: await this.service.decideCancellation(id, body, user) },
    };
  }

  @Delete(':id')
  @HttpCode(204)
  async withdraw(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: UserPayload): Promise<void> {
    await this.service.withdrawCancellation(id, user);
  }
}

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Occurrence,
      Event,
      BudgetPlan,
      User,
      Milestone,
      Task,
      Thread,
      ThreadComment,
      CancellationRequest,
    ]),
  ],
  controllers: [MilestoneController, TaskController, ThreadController, ThreadCommentController, CancellationRequestController],
  providers: [SessionAccess, SessionWorkspaceService],
})
export class SessionWorkspaceModule {}
