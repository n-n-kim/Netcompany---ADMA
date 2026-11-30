import { Injectable, UnprocessableEntityException, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, FindOptionsWhere, In, ArrayContains } from 'typeorm';
import { z } from 'zod';
import { UserPayload } from 'src/common/types/user-payload';
import { isClubOwner, isChairmanOrFc } from 'src/common/utils/role';
import { buildWhere } from 'src/common/zod/list.zod';
import { Occurrence } from '../../occurrence/entities/occurrence.entity';
import { OccurrenceStatus } from '../../occurrence/enums/occurrence.enum';
import { cancellationListSchema } from '../dto/queries/cancellation-list.dto';
import { commentListSchema } from '../dto/queries/comment-list.dto';
import { milestoneListSchema } from '../dto/queries/milestone-list.dto';
import { taskListSchema } from '../dto/queries/task-list.dto';
import { threadListSchema } from '../dto/queries/thread-list.dto';
import { createCancellationSchema } from '../dto/requests/create-cancellation.dto';
import { createCommentSchema } from '../dto/requests/create-comment.dto';
import { createMilestoneSchema } from '../dto/requests/create-milestone.dto';
import { createTaskSchema } from '../dto/requests/create-task.dto';
import { createThreadSchema } from '../dto/requests/create-thread.dto';
import { decideCancellationSchema } from '../dto/requests/decide-cancellation.dto';
import { patchMilestoneSchema } from '../dto/requests/patch-milestone.dto';
import { patchTaskSchema } from '../dto/requests/patch-task.dto';
import { CancellationRequest } from '../entities/cancellation-request.entity';
import { Milestone } from '../entities/milestone.entity';
import { Task } from '../entities/task.entity';
import { ThreadComment } from '../entities/thread-comment.entity';
import { Thread } from '../entities/thread.entity';
import { CancellationStatus } from '../enums/cancellation-status.enum';
import { SessionAccess } from './session-access.service';
import { assertCanStillCancel } from 'src/common/utils/session-cutoff';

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
    const { occurrence, event, member } = await this.access.get(body.occurrenceId, user);
    if (!member || !isClubOwner(user)) throw new ForbiddenException('Only the club owner can ask to cancel a session');
    if (occurrence.status !== OccurrenceStatus.SCHEDULED) throw new ConflictException('Only a scheduled session can be cancelled');
    // only up to 12 hours before it starts
    assertCanStillCancel(occurrence.occurrenceDate, occurrence.startTime ?? event.startTime);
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
    const { occurrence, event } = await this.access.get(request.occurrenceId, user);
    if (request.status !== CancellationStatus.PENDING) throw new ConflictException('The request was already decided');
    // approving cancels the session: same 12-hour limit (rejecting is always possible)
    if (body.status === CancellationStatus.APPROVED) {
      assertCanStillCancel(occurrence.occurrenceDate, occurrence.startTime ?? event.startTime);
    }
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
