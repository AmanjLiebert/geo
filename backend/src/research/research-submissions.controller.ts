import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { RouteConfig } from '@nestjs/platform-fastify';
import type { FastifyRequest } from 'fastify';
import { Permission } from '../identity/access-control';
import {
  CurrentAuth,
  HighRiskAction,
  Public,
  RequirePermissions,
} from '../identity/access.decorators';
import { AuthContext } from '../identity/auth-context';
import {
  ApproveResearchSubmissionDto,
  PublicResearchCatalogueDto,
  PublicResearchListDto,
  RejectResearchSubmissionDto,
  ResearchPageDto,
  ResearchSubmissionListDto,
  ResearchSubmissionMetadataDto,
  ResearchUploadDto,
} from './dto/research-submission.dto';
import { ResearchSubmissionsService } from './research-submissions.service';

const noStore = 'private, no-store';
const uploadRate = { rateLimit: { max: 12, timeWindow: 60_000 } };

@Controller('research-submissions')
@RequirePermissions(Permission.VIEW_OWN_ACCOUNT)
export class ResearchSubmissionsController {
  constructor(private readonly submissions: ResearchSubmissionsService) {}

  @Get('mine')
  @Header('Cache-Control', noStore)
  mine(@CurrentAuth() auth: AuthContext, @Query() query: ResearchSubmissionListDto) {
    return this.submissions.listOwn(auth, query.offset);
  }

  @Get('mine/:id')
  @Header('Cache-Control', noStore)
  ownAttempt(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.submissions.getOwn(auth, id);
  }

  @Get('mine/:id/page')
  @Header('Cache-Control', noStore)
  async ownPreview(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchPageDto,
    @Req() request: FastifyRequest,
  ) {
    return inlinePage(
      await this.submissions.ownPage(auth, id, query.page, request.method === 'HEAD', query.format),
    );
  }

  @Post()
  @RouteConfig(uploadRate)
  @Header('Cache-Control', noStore)
  start(@CurrentAuth() auth: AuthContext, @Body() input: ResearchUploadDto) {
    return this.submissions.start(auth, input);
  }

  @Post(':id/resubmit')
  @RouteConfig(uploadRate)
  @Header('Cache-Control', noStore)
  resubmit(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ResearchUploadDto,
  ) {
    return this.submissions.start(auth, input, id);
  }

  @Post(':id/resubmit-existing')
  @RouteConfig(uploadRate)
  @Header('Cache-Control', noStore)
  resubmitExisting(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ResearchSubmissionMetadataDto,
  ) {
    return this.submissions.resubmitExisting(auth, id, input);
  }

  @Post(':id/confirm')
  @RouteConfig(uploadRate)
  @Header('Cache-Control', noStore)
  confirm(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.submissions.confirm(auth, id);
  }
}

@Controller('research-review')
@RequirePermissions(Permission.MANAGE_RESEARCH)
export class ResearchReviewController {
  constructor(private readonly submissions: ResearchSubmissionsService) {}

  @Get()
  @Header('Cache-Control', noStore)
  list(@CurrentAuth() auth: AuthContext, @Query() query: ResearchSubmissionListDto) {
    return this.submissions.listReview(auth, query.offset);
  }

  @Get(':id')
  @Header('Cache-Control', noStore)
  details(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.submissions.getReview(auth, id);
  }

  @Get(':id/page')
  @Header('Cache-Control', noStore)
  async preview(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchPageDto,
    @Req() request: FastifyRequest,
  ) {
    return inlinePage(
      await this.submissions.reviewPage(
        auth,
        id,
        query.page,
        request.method === 'HEAD',
        query.format,
      ),
    );
  }

  @Post(':id/approve')
  @HighRiskAction()
  @Header('Cache-Control', noStore)
  approve(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ApproveResearchSubmissionDto,
  ) {
    return this.submissions.approve(auth, id, input);
  }

  @Post(':id/reject')
  @HighRiskAction()
  @Header('Cache-Control', noStore)
  reject(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: RejectResearchSubmissionDto,
  ) {
    return this.submissions.reject(auth, id, input.feedback);
  }
}

@Controller('public/research')
@Public()
export class PublicResearchController {
  constructor(private readonly submissions: ResearchSubmissionsService) {}

  @Get()
  @Header('Cache-Control', noStore)
  list(@Query() query: PublicResearchListDto) {
    return this.submissions.listPublic(query.q, query.offset);
  }

  @Get('catalogue')
  @Header('Cache-Control', noStore)
  catalogue(@Query() query: PublicResearchCatalogueDto) {
    return this.submissions.publicCatalogue(query);
  }

  @Get(':id')
  @Header('Cache-Control', noStore)
  details(@Param('id', ParseUUIDPipe) id: string) {
    return this.submissions.getPublic(id);
  }

  @Get(':id/page')
  @Header('Cache-Control', noStore)
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async page(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchPageDto,
    @Req() request: FastifyRequest,
  ) {
    return inlinePage(
      await this.submissions.publicPage(id, query.page, request.method === 'HEAD', query.format),
    );
  }
}

function inlinePage({
  stream,
  contentType,
  contentLength,
}: Awaited<ReturnType<ResearchSubmissionsService['publicPage']>>) {
  return new StreamableFile(stream, {
    type: contentType,
    length: contentLength,
    disposition: 'inline',
  });
}
