import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { ScientificTrustController } from './scientific-trust.controller';
import { ScientificTrustService } from './scientific-trust.service';
import { ManagedVisitorMapController, PublicVisitorMapController } from './visitor-map.controller';
import { VisitorMapService } from './visitor-map.service';

@Module({
  imports: [MediaModule],
  controllers: [ScientificTrustController, ManagedVisitorMapController, PublicVisitorMapController],
  providers: [ScientificTrustService, VisitorMapService],
  exports: [ScientificTrustService],
})
export class PublishingModule {}
