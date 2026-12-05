import { Module } from '@nestjs/common';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { AssistantLlmService } from './assistant-llm.service';
import { AssistantFeedbackService } from './assistant-feedback.service';
import { AssistantConversationsService } from './assistant-conversations.service';
import { AssistantRetentionService } from './assistant-retention.service';

@Module({ controllers: [AssistantController], providers: [AssistantService, AssistantLlmService, AssistantFeedbackService, AssistantConversationsService, AssistantRetentionService] })
export class AssistantModule {}
