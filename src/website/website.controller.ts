import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { diskStorage } from 'multer';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { WebsiteService } from './website.service';
import { ContactMessageDto, CreateWebEntryDto, MarkHandledDto, NewsletterDto, SiteSettingsDto, UpdateWebEntryDto } from './dto/web-entry.dto';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { User } from '../entities/user.entity';
import { dataPath } from '../common/paths';

const uploadDir = dataPath('uploads', 'website');
fs.mkdirSync(uploadDir, { recursive: true });
const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const DOC_TYPES: Record<string, string> = { ...IMAGE_TYPES, 'application/pdf': '.pdf' };

/** Website content, managed by the system administrator and whoever holds the WEBSITE permission. */
@ApiTags('Website')
@ApiBearerAuth()
@Controller('website')
export class WebsiteController {
  constructor(private readonly website: WebsiteService) {}

  @Get('entries')
  @ApiList()
  @RequirePermission(R.WEBSITE, A.VIEW)
  list(@List() q: ListQuery, @Query('kind') kind?: string, @Query('published') published?: string) {
    return this.website.list(q, { kind, published });
  }

  @Get('entries/:id')
  @RequirePermission(R.WEBSITE, A.VIEW)
  one(@Param('id', ParseUUIDPipe) id: string) {
    return this.website.findOne(id);
  }

  @Post('entries')
  @RequirePermission(R.WEBSITE, A.CREATE)
  create(@Body() dto: CreateWebEntryDto, @CurrentUser() user: User) {
    return this.website.create(dto, user.id);
  }

  @Patch('entries/:id')
  @RequirePermission(R.WEBSITE, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateWebEntryDto, @CurrentUser() user: User) {
    return this.website.update(id, dto, user.id);
  }

  @Delete('entries/:id')
  @HttpCode(204)
  @RequirePermission(R.WEBSITE, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.website.remove(id);
  }

  @Post('uploads')
  @RequirePermission(R.WEBSITE, A.UPLOAD)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({ destination: uploadDir, filename: (_r, f, cb) => cb(null, `${crypto.randomUUID()}${DOC_TYPES[f.mimetype]}`) }),
      limits: { fileSize: 8 * 1024 * 1024, files: 1 },
      fileFilter: (_r, f, cb) => (DOC_TYPES[f.mimetype] ? cb(null, true) : cb(new BadRequestException('Only JPEG, PNG, WebP or PDF files'), false)),
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Choose a file');
    return { url: `/uploads/website/${file.filename}` };
  }

  @Get('settings')
  @RequirePermission(R.WEBSITE, A.VIEW)
  settings() {
    return this.website.getSite();
  }

  @Put('settings')
  @RequirePermission(R.WEBSITE, A.UPDATE)
  saveSettings(@Body() dto: SiteSettingsDto) {
    return this.website.saveSite(dto);
  }

  @Get('messages')
  @ApiList()
  @RequirePermission(R.WEBSITE, A.VIEW)
  messages(@List() q: ListQuery, @Query('type') type?: string, @Query('handled') handled?: string) {
    return this.website.listMessages(q, { type, handled });
  }

  @Patch('messages/:id')
  @RequirePermission(R.WEBSITE, A.UPDATE)
  mark(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MarkHandledDto) {
    return this.website.markMessage(id, dto.handled);
  }

  @Delete('messages/:id')
  @HttpCode(204)
  @RequirePermission(R.WEBSITE, A.DELETE)
  removeMessage(@Param('id', ParseUUIDPipe) id: string) {
    return this.website.removeMessage(id);
  }
}

/** What the public website reads. No sign-in; only published content and totals. */
@ApiTags('Public website')
@Public()
@Controller('public/site')
export class PublicSiteController {
  constructor(private readonly website: WebsiteService) {}

  @Get()
  site() {
    return this.website.publicSite();
  }

  @Get('entries')
  @ApiList()
  entries(@List() q: ListQuery, @Query('kind') kind?: string, @Query('section') section?: string) {
    return this.website.publicList(kind, q, section);
  }

  @Get('entries/:kind/:slug')
  entry(@Param('kind') kind: string, @Param('slug') slug: string) {
    return this.website.publicOne(kind, slug);
  }

  @Post('contact')
  @Throttle({ default: { ttl: 15 * 60_000, limit: 5 } })
  contact(@Body() dto: ContactMessageDto) {
    return this.website.contact(dto);
  }

  @Post('newsletter')
  @Throttle({ default: { ttl: 15 * 60_000, limit: 5 } })
  subscribe(@Body() dto: NewsletterDto) {
    return this.website.subscribe(dto);
  }
}
