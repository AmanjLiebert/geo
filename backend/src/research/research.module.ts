import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { ResearchController } from './research.controller';
import {
  PublicResearchController,
  ResearchReviewController,
  ResearchSubmissionsController,
} from './research-submissions.controller';
import { ResearchSubmissionsService } from './research-submissions.service';
import { ResearchService } from './research.service';

@Module({
  imports: [MediaModule],
  controllers: [
    ResearchController,
    ResearchSubmissionsController,
    ResearchReviewController,
    PublicResearchController,
  ],
  providers: [ResearchService, ResearchSubmissionsService],
})
export class ResearchModule {}
