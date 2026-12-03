import { Module } from '@nestjs/common';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { AssistantLlmService } from './assistant-llm.service';
import { AssistantFeedbackService } from './assistant-feedback.service';

@Module({ controllers: [AssistantController], providers: [AssistantService, AssistantLlmService, AssistantFeedbackService] })
export class AssistantModule {}
