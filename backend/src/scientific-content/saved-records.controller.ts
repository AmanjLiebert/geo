import { Controller, Delete, Get, Header, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { Permission } from '../identity/access-control';
import { CurrentAuth, RequirePermissions } from '../identity/access.decorators';
import { AuthContext } from '../identity/auth-context';
import { RecordsService } from './records.service';

@Controller('saved-records')
@RequirePermissions(Permission.MANAGE_SAVED_RECORDS)
export class SavedRecordsController {
  constructor(private readonly records: RecordsService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@CurrentAuth() auth: AuthContext) {
    return this.records.listSaved(auth.user.id);
  }

  @Get('public/:id')
  @Header('Cache-Control', 'private, no-store')
  publicStatus(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.records.savedStatus(auth.user.id, id);
  }

  @Put('public/:id')
  @Header('Cache-Control', 'private, no-store')
  savePublic(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.records.savePublic(auth.user.id, id);
  }

  @Delete('public/:id')
  @Header('Cache-Control', 'private, no-store')
  unsavePublic(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.records.unsavePublic(auth.user.id, id);
  }

  @Put(':recordId')
  save(@CurrentAuth() auth: AuthContext, @Param('recordId', ParseUUIDPipe) recordId: string) {
    return this.records.save(auth.user.id, recordId);
  }

  @Delete(':recordId')
  unsave(@CurrentAuth() auth: AuthContext, @Param('recordId', ParseUUIDPipe) recordId: string) {
    return this.records.unsave(auth.user.id, recordId);
  }
}
