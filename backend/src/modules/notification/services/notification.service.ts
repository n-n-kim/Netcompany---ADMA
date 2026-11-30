import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, In, IsNull, Not, Repository } from 'typeorm';
import { RoleName } from 'src/common/enums/role-name.enum';
import { PaginationResult } from 'src/common/repository/base.repository';
import { UserPayload } from 'src/common/types/user-payload';
import { buildWhere } from 'src/common/zod/list.zod';
import { AdhocRequest } from '../../adhoc-request/entities/adhoc-request.entity';
import { BudgetPlan } from '../../budget-plan/entities/budget-plan.entity';
import { Club } from '../../club/entities/club.entity';
import { ReviewComment } from '../../review/entities/review-comment.entity';
import { ReviewSubmission } from '../../review/entities/review-submission.entity';
import { SubmissionStatus, SubmitType } from '../../review/enums/review.enum';
import { User } from '../../user/entities/user.entity';
import type { ExpenseInvoice } from '../../expense/entities/expense-invoice.entity';
import { NotificationListQuery } from '../dto/queries/notification-list-query.dto';
import { Notification } from '../entities/notification.entity';
import { NotificationType } from '../enums/notification-type.enum';
import { NotificationRepository } from '../repositories/notification.repository';

const BOARD = [RoleName.CHAIRMAN, RoleName.FINANCIAL_CONTROLLER];
const CLUB = [RoleName.CLUB_OWNER, RoleName.CONTRIBUTOR];

/** What a submission is about, for titles, links and recipients. */
interface Subject {
  submission: ReviewSubmission;
  clubId: string;
  clubName: string;
  code: string;
  /** ad-hoc: the event title */
  title: string | null;
  boardLink: string;
  clubLink: string;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly notificationRepository: NotificationRepository,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(Club) private readonly clubRepository: Repository<Club>,
    @InjectRepository(BudgetPlan) private readonly planRepository: Repository<BudgetPlan>,
    @InjectRepository(AdhocRequest) private readonly adhocRepository: Repository<AdhocRequest>,
    @InjectRepository(ReviewComment) private readonly commentRepository: Repository<ReviewComment>,
  ) {}

  // ─── reads / read state (own notifications only) ──────────────────────────

  async findAll(query: NotificationListQuery, user: UserPayload): Promise<PaginationResult<Notification>> {
    const where = buildWhere<Notification>(query, { idLists: ['actorId'], equals: ['type', 'title', 'link'] });
    if (query.unread !== undefined) where.readAt = query.unread ? IsNull() : Not(IsNull());
    // access scope last: a user only ever sees their own
    where.recipientId = user.userId;
    return this.notificationRepository.findWithPagination({ where, order: { createdAt: 'DESC' }, page: query.page, limit: query.limit });
  }

  async markRead(id: string, read: boolean, user: UserPayload): Promise<Notification> {
    const notification = await this.notificationRepository.findOneBy({ id, recipientId: user.userId });
    if (!notification) throw new NotFoundException('Notification not found');
    notification.readAt = read ? (notification.readAt ?? new Date()) : null;
    return this.notificationRepository.save(notification);
  }

  async markAllRead(user: UserPayload): Promise<void> {
    await this.notificationRepository.update({ recipientId: user.userId, readAt: IsNull() }, { readAt: new Date() });
  }

  // ─── events of the review flow (never break the action that caused them) ──

  /** A club sent a plan / ad-hoc event: the Chairman and FC. */
  async onSubmitted(submission: ReviewSubmission, actor: UserPayload): Promise<void> {
    await this.safely(async () => {
      const s = await this.subject(submission);
      const kind =
        submission.submitType === SubmitType.RESUBMIT ? 'resubmitted' : submission.submitType === SubmitType.ADDITION ? 'sent an adjustment for' : 'submitted';
      const recipients = await this.usersWith({ roleName: In(BOARD) });
      await this.send(recipients, actor.userId, {
        type: NotificationType.SUBMITTED,
        title: s.title ? `${s.clubName} ${kind} the ad-hoc event ${s.code}` : `${s.clubName} ${kind} ${s.code}`,
        body: s.title ?? `Round #${submission.sequenceNo}`,
        link: s.boardLink,
      });
    });
  }

  /** A club submitted an expense invoice: every active Financial Controller. */
  async onExpenseSubmitted(invoice: ExpenseInvoice, actor: UserPayload): Promise<void> {
    await this.safely(async () => {
      const club = await this.clubRepository.findOneBy({ id: invoice.clubId });
      const recipients = await this.usersWith({ roleName: RoleName.FINANCIAL_CONTROLLER });
      await this.send(recipients, actor.userId, {
        type: NotificationType.EXPENSE_SUBMITTED,
        title: `${club?.name ?? 'A club'} submitted an expense invoice`,
        body: `${invoice.invoiceNumber} · ${invoice.vendorName}`,
        link: `/expenses/${invoice.id}`,
      });
    });
  }

  /** The Chairman finished or rejected a review: the members of the club. */
  async onReviewed(submission: ReviewSubmission, actor: UserPayload): Promise<void> {
    await this.safely(async () => {
      const s = await this.subject(submission);
      const what = s.title ? `Ad-hoc event ${s.code}` : s.code;
      const title =
        submission.status === SubmissionStatus.APPROVED
          ? `${what} was approved`
          : submission.status === SubmissionStatus.REJECTED
            ? `${what} was rejected`
            : `The Chairman asked for changes on ${what}`;
      const recipients = await this.usersWith({ clubId: s.clubId, roleName: In(CLUB) });
      await this.send(recipients, actor.userId, {
        type: NotificationType.REVIEWED,
        title,
        body: submission.decisionNote ?? s.title,
        link: s.clubLink,
      });
    });
  }

  /**
   * A message on a submission goes to the other side, never to its author:
   * - from the board: every member of the club;
   * - from the club: the reviewer and the board members who joined the discussion,
   *   or every Chairman / FC when nobody of the board is involved yet.
   */
  async onComment(comment: ReviewComment, submission: ReviewSubmission, actor: UserPayload): Promise<void> {
    await this.safely(async () => {
      const s = await this.subject(submission);
      const author = await this.userRepository.findOneBy({ id: actor.userId });
      const fromBoard = BOARD.includes(actor.roleName);
      let recipients: User[];
      if (fromBoard) {
        recipients = await this.usersWith({ clubId: s.clubId, roleName: In(CLUB) });
      } else {
        const authors = await this.commentRepository.find({ where: { submissionId: submission.id }, select: { authorId: true } });
        const involved = [...new Set([submission.reviewedById, ...authors.map((a) => a.authorId)].filter((x): x is string => Boolean(x)))];
        recipients = involved.length ? await this.usersWith({ id: In(involved), roleName: In(BOARD) }) : [];
        if (!recipients.length) recipients = await this.usersWith({ roleName: In(BOARD) });
      }
      const text = comment.body.length > 140 ? `${comment.body.slice(0, 137)}…` : comment.body;
      await this.send(recipients, actor.userId, {
        type: NotificationType.COMMENT,
        title: `${author?.name ?? 'Someone'} commented on ${s.code}`,
        body: text,
        // the discussion lives on a review item: the page opens it from ?comment=
        link: `${fromBoard ? s.clubLink : s.boardLink}${comment.reviewItemId ? `?comment=${comment.reviewItemId}` : ''}`,
      });
    });
  }

  // ─── helpers ──────────────────────────────────────────────────────────────

  private async subject(submission: ReviewSubmission): Promise<Subject> {
    if (submission.adhocRequestId) {
      const request = await this.adhocRepository.findOneByOrFail({ id: submission.adhocRequestId });
      const club = await this.clubRepository.findOneBy({ id: request.clubId });
      return {
        submission,
        clubId: request.clubId,
        clubName: club?.name ?? 'A club',
        code: request.code,
        title: request.title,
        boardLink: `/adhoc-review/${submission.id}`,
        clubLink: `/planning/adhoc/${request.id}/rounds/${submission.id}`,
      };
    }
    const plan = await this.planRepository.findOneByOrFail({ id: submission.budgetPlanId! });
    const club = await this.clubRepository.findOneBy({ id: plan.clubId });
    return {
      submission,
      clubId: plan.clubId,
      clubName: club?.name ?? 'A club',
      code: plan.code,
      title: null,
      boardLink: `/approval-queue/${submission.id}`,
      clubLink: `/planning/feedback/${submission.id}`,
    };
  }

  private usersWith(where: FindOptionsWhere<User>): Promise<User[]> {
    return this.userRepository.find({ where: { ...where, isActive: true }, select: { id: true } });
  }

  private async send(
    recipients: User[],
    actorId: string,
    content: { type: NotificationType; title: string; body: string | null; link: string },
  ): Promise<void> {
    const ids = [...new Set(recipients.map((r) => r.id))].filter((id) => id !== actorId);
    if (!ids.length) return;
    await this.notificationRepository.insert(ids.map((recipientId) => ({ ...content, recipientId, actorId, readAt: null })));
  }

  private async safely(work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.logger.error('Could not create notifications', error instanceof Error ? error.stack : String(error));
    }
  }
}
