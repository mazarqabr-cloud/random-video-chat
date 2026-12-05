import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { EvidenceUploadTicket, ReportInput, ReportSummary, ViolationCategory } from '@rvc/contracts';
import { DatabaseService } from '../../database/database.service';
import { CallsService } from '../calls/calls.service';
import { EvidenceService } from '../evidence/evidence.service';
import { AiGatewayService } from '../ai-gateway/ai-gateway.service';
import { isUniqueViolation } from '../users/users.service';

interface ReportRow {
  id: string;
  conversation_id: string;
  category_key: string;
  state: ReportSummary['state'];
  created_at: Date;
  evidence_protected: boolean;
}

@Injectable()
export class ReportingService {
  constructor(
    private readonly db: DatabaseService,
    private readonly calls: CallsService,
    private readonly evidence: EvidenceService,
    private readonly ai: AiGatewayService,
  ) {}

  async categories(): Promise<ViolationCategory[]> {
    const { rows } = await this.db.query<{ key: string; enabled: boolean }>(
      'SELECT key, enabled FROM violation_category WHERE enabled = true ORDER BY sort_order',
    );
    return rows.map((r) => ({ key: r.key, enabled: r.enabled }));
  }

  /**
   * Creates a report and an evidence upload ticket. The reported user is taken
   * from the conversation, never from client input.
   */
  async create(
    reporterId: string,
    input: ReportInput,
    idempotencyKey: string | null,
  ): Promise<{ report: ReportSummary; upload: EvidenceUploadTicket }> {
    const conversation = await this.calls.get(input.conversationId);
    this.calls.assertParticipant(conversation, reporterId);
    const reportedUserId = this.calls.peerOf(conversation, reporterId);

    const category = await this.db.query('SELECT key FROM violation_category WHERE key = $1 AND enabled = true', [input.categoryKey]);
    if (category.rowCount === 0) throw new BadRequestException('Unknown violation category');

    let row: ReportRow;
    try {
      const inserted = await this.db.query<ReportRow>(
        `INSERT INTO report (reporter_id, reported_user_id, conversation_id, category_key, description, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, conversation_id, category_key, state, created_at, evidence_protected`,
        [reporterId, reportedUserId, conversation.id, input.categoryKey, input.description ?? null, idempotencyKey],
      );
      row = inserted.rows[0];
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({ error: { code: 'DUPLICATE_REPORT', message: 'This conversation was already reported' } });
      }
      throw err;
    }

    await this.flagAbuseIfNeeded(reporterId);
    const ticket = this.evidence.createUploadTicket(row.id);
    await this.db.query('UPDATE report SET evidence_object_key = $2 WHERE id = $1', [row.id, ticket.objectKey]);

    return {
      report: this.toSummary(row),
      upload: {
        reportId: row.id,
        uploadUrl: ticket.uploadUrl,
        objectKey: ticket.objectKey,
        expiresAt: ticket.expiresAt.toISOString(),
        maxBytes: ticket.maxBytes,
      },
    };
  }

  /** Called once the client confirms the encrypted evidence upload finished. */
  async confirmEvidence(reportId: string, reporterId: string): Promise<ReportSummary> {
    const { rows } = await this.db.query<ReportRow & { reporter_id: string; description: string | null }>(
      'SELECT * FROM report WHERE id = $1',
      [reportId],
    );
    const report = rows[0];
    if (!report) throw new NotFoundException();
    if (report.reporter_id !== reporterId) throw new ForbiddenException();

    const assessment = await this.ai.assess({ categoryKey: report.category_key, description: report.description });
    await this.db.tx(async (client) => {
      await this.db.query("UPDATE report SET state = 'under_review' WHERE id = $1", [reportId], client);
      await this.db.query(
        `INSERT INTO moderation_assessment (report_id, source, category_key, confidence, summary, requires_human_review)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [reportId, assessment.source, assessment.categoryKey, assessment.confidence, assessment.summary, assessment.requiresHumanReview],
        client,
      );
    });
    return { ...this.toSummary(report), state: 'under_review' };
  }

  async listMine(reporterId: string): Promise<ReportSummary[]> {
    const { rows } = await this.db.query<ReportRow>(
      'SELECT id, conversation_id, category_key, state, created_at, evidence_protected FROM report WHERE reporter_id = $1 ORDER BY created_at DESC LIMIT 50',
      [reporterId],
    );
    return rows.map((row) => this.toSummary(row));
  }

  /** Heuristic: many reports in a short window are flagged for admin review. */
  private async flagAbuseIfNeeded(reporterId: string): Promise<void> {
    const { rows } = await this.db.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM report WHERE reporter_id = $1 AND created_at > now() - interval '1 hour'",
      [reporterId],
    );
    if (Number(rows[0].count) > 5) {
      await this.db.query(
        "UPDATE report SET abuse_flag = true WHERE reporter_id = $1 AND created_at > now() - interval '1 hour'",
        [reporterId],
      );
    }
  }

  private toSummary(row: ReportRow): ReportSummary {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      categoryKey: row.category_key,
      state: row.state,
      createdAt: row.created_at.toISOString(),
      evidenceProtected: row.evidence_protected,
    };
  }
}
