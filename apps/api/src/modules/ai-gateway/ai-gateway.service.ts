import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ModerationAssessment } from '@rvc/contracts';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';

export interface AiProvider {
  readonly name: string;
  assess(input: { categoryKey: string; description: string | null }): Promise<ModerationAssessment>;
}

/**
 * Provider-independent gateway. With AI_PROVIDER=disabled every report goes
 * straight to the human queue, so moderation never depends on an AI service.
 * AI output is advisory only and never applies a punishment.
 */
@Injectable()
export class AiGatewayService {
  private readonly logger = new Logger(AiGatewayService.name);
  private readonly providers = new Map<string, AiProvider>();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  register(provider: AiProvider): void {
    this.providers.set(provider.name, provider);
  }

  get enabled(): boolean {
    return this.config.aiProvider !== 'disabled' && this.providers.has(this.config.aiProvider);
  }

  async assess(input: { categoryKey: string; description: string | null }): Promise<ModerationAssessment> {
    const provider = this.providers.get(this.config.aiProvider);
    if (!provider) {
      return { source: 'human', categoryKey: null, confidence: null, summary: 'AI assessment unavailable; queued for human review.', requiresHumanReview: true };
    }
    try {
      const assessment = await provider.assess(input);
      return { ...assessment, source: 'ai' };
    } catch (err) {
      this.logger.error(`AI provider ${provider.name} failed: ${(err as Error).message}`);
      return { source: 'human', categoryKey: null, confidence: null, summary: 'AI provider failed; queued for human review.', requiresHumanReview: true };
    }
  }
}
