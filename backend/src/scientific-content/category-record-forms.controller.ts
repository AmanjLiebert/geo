import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Permission } from '../identity/access-control';
import { CurrentAuth, RequirePermissions } from '../identity/access.decorators';
import { AuthContext } from '../identity/auth-context';
import { CategoryRecordFormsService } from './category-record-forms.service';
import {
  ArchiveCategoryRecordFormDto,
  CreateCategoryRecordFormDto,
  EditCategoryRecordFormDto,
} from './dto/category-record-form.dto';

@Controller('scientific-structure/categories/:categoryId/record-types')
@RequirePermissions(Permission.MANAGE_SCIENTIFIC_CONTENT)
export class CategoryRecordFormsController {
  constructor(private readonly forms: CategoryRecordFormsService) {}

  @Get('manage')
  @Header('Cache-Control', 'private, no-store')
  list(@Param('categoryId', ParseUUIDPipe) categoryId: string) {
    return this.forms.list(categoryId);
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  create(
    @CurrentAuth() auth: AuthContext,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Body() input: CreateCategoryRecordFormDto,
  ) {
    return this.forms.create(auth.user.id, categoryId, input);
  }

  @Patch(':recordTypeId')
  @Header('Cache-Control', 'private, no-store')
  edit(
    @CurrentAuth() auth: AuthContext,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Param('recordTypeId', ParseUUIDPipe) recordTypeId: string,
    @Body() input: EditCategoryRecordFormDto,
  ) {
    return this.forms.edit(auth.user.id, categoryId, recordTypeId, input);
  }

  @Post(':recordTypeId/archive')
  @Header('Cache-Control', 'private, no-store')
  archive(
    @CurrentAuth() auth: AuthContext,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Param('recordTypeId', ParseUUIDPipe) recordTypeId: string,
    @Body() input: ArchiveCategoryRecordFormDto,
  ) {
    return this.forms.archive(auth.user.id, categoryId, recordTypeId, input);
  }
}
