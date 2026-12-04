import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import type { Readable } from 'node:stream';
import { Permission } from '../identity/access-control';
import {
  CurrentAuth,
  HighRiskAction,
  Public,
  RequirePermissions,
} from '../identity/access.decorators';
import type { AuthContext } from '../identity/auth-context';
import { CreateMediaUploadDto } from '../media/dto/create-media-upload.dto';
import { MediaService } from '../media/media.service';
import {
  ManagedMapListQueryDto,
  MapDocumentPageDto,
  MapListQueryDto,
  PublicMapListQueryDto,
  SaveMapEntryDto,
} from './dto/visitor-map.dto';
import { VisitorMapService } from './visitor-map.service';

const noStore = 'private, no-store';

@Controller('map')
@RequirePermissions(Permission.MANAGE_SCIENTIFIC_CONTENT)
export class ManagedVisitorMapController {
  constructor(
    private readonly map: VisitorMapService,
    private readonly media: MediaService,
  ) {}

  @Get('entries')
  @Header('Cache-Control', noStore)
  entries(@CurrentAuth() auth: AuthContext, @Query() query: ManagedMapListQueryDto) {
    return this.map.listManaged(auth, query);
  }

  @Get('records')
  @Header('Cache-Control', noStore)
  records(@CurrentAuth() auth: AuthContext, @Query() query: MapListQueryDto) {
    return this.map.records(auth, query);
  }

  @Get('records/:id')
  @Header('Cache-Control', noStore)
  record(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.map.recordOptions(auth, id);
  }

  @Post('uploads')
  @Header('Cache-Control', noStore)
  upload(@CurrentAuth() auth: AuthContext, @Body() input: CreateMediaUploadDto) {
    return this.media.initiate(auth.user.id, input, true);
  }

  @Post('entries')
  @HighRiskAction()
  @Header('Cache-Control', noStore)
  create(@CurrentAuth() auth: AuthContext, @Body() input: SaveMapEntryDto) {
    return this.map.save(auth, input);
  }

  @Patch('entries/:id')
  @HighRiskAction()
  @Header('Cache-Control', noStore)
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: SaveMapEntryDto,
  ) {
    return this.map.save(auth, input, id);
  }

  @Post('entries/:id/hide')
  @HighRiskAction()
  @Header('Cache-Control', noStore)
  hide(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.map.hide(auth, id);
  }
}

@Controller('public/map')
@Public()
export class PublicVisitorMapController {
  constructor(
    private readonly map: VisitorMapService,
    private readonly media: MediaService,
  ) {}

  @Get('entries')
  @Header('Cache-Control', noStore)
  entries(@Query() query: PublicMapListQueryDto) {
    return this.map.listPublic(query);
  }

  @Get('entries/:id/image')
  @Header('Cache-Control', noStore)
  async image(@Param('id', ParseUUIDPipe) id: string) {
    const asset = await this.map.publicMedia(id, 'image');
    const image = await this.media.publicInlineImage(asset);
    if (image.stream) return this.stream(image.stream, image.contentType, image.contentLength);
  }

  @Get('entries/:id/document')
  @Header('Cache-Control', noStore)
  async document(@Param('id', ParseUUIDPipe) id: string, @Query() query: MapDocumentPageDto) {
    const asset = await this.map.publicMedia(id, 'document');
    const page = await this.media.publicInlineMapDocumentPage(asset, query.page);
    return this.stream(page.stream, page.contentType, page.contentLength);
  }

  @Get('entries/:id/video')
  @Header('Cache-Control', noStore)
  @Header('Accept-Ranges', 'bytes')
  async video(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('range') range: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const asset = await this.map.publicMedia(id, 'video');
    const video = await this.media.publicInlineMapVideo(asset, range);
    if (video.contentRange) reply.code(206).header('Content-Range', video.contentRange);
    return this.stream(video.stream, video.contentType, video.contentLength);
  }

  private stream(stream: Readable, type: string, length?: number) {
    return new StreamableFile(stream, { type, length, disposition: 'inline' });
  }
}
