import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Res, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { diskStorage } from 'multer';
import * as crypto from 'crypto';
import * as path from 'path';
import { ALLOWED_EXT, DRIVE_DIR, DriveService, MAX_FILE_MB } from './drive.service';
import { CreateFolderDto, ShareDto, UpdateItemDto } from './dto/drive.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { User } from '../entities/user.entity';

const INLINE = /^(application\/pdf|image\/(png|jpeg|webp|gif)|audio\/|video\/mp4|text\/plain)/;

/** Everyone's own drive. Signing in is enough; each item checks its owner and shares. */
@ApiTags('Documents')
@ApiBearerAuth()
@Controller('drive')
export class DriveController {
  constructor(private readonly drive: DriveService) {}

  @Get('items')
  @ApiOperation({ summary: 'Your drive (view=mine), what others shared with you (view=shared), or a folder (parentId)' })
  list(@CurrentUser() user: User, @Query('parentId') parentId?: string, @Query('view') view?: string, @Query('q') q?: string) {
    if (parentId && !/^[0-9a-f-]{36}$/i.test(parentId)) throw new BadRequestException('File not found');
    return this.drive.list(user, { parentId, view, q });
  }

  @Get('usage')
  usage(@CurrentUser() user: User) {
    return this.drive.usage(user);
  }

  @Post('folders')
  createFolder(@Body() dto: CreateFolderDto, @CurrentUser() user: User) {
    return this.drive.createFolder(dto, user);
  }

  @Post('files')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' }, parentId: { type: 'string' } } } })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({ destination: DRIVE_DIR, filename: (_req, _file, cb) => cb(null, crypto.randomUUID()) }),
      limits: { fileSize: MAX_FILE_MB * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        const ext = path.extname(file.originalname).slice(1).toLowerCase();
        cb(ALLOWED_EXT.has(ext) ? null : new BadRequestException('This type of file cannot be stored'), ALLOWED_EXT.has(ext));
      },
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File, @Body('parentId') parentId: string | undefined, @CurrentUser() user: User) {
    if (!file) throw new BadRequestException('Choose a file to upload');
    if (parentId && !/^[0-9a-f-]{36}$/i.test(parentId)) throw new BadRequestException('File not found');
    return this.drive.upload(file, parentId || undefined, user);
  }

  @Get('items/:id/download')
  async download(@Param('id', ParseUUIDPipe) id: string, @Query('inline') inline: string | undefined, @CurrentUser() user: User, @Res() res: Response) {
    const f = await this.drive.open(id, user);
    const show = inline === '1' && INLINE.test(f.mimeType ?? '');
    res.set({
      'Content-Type': show ? f.mimeType! : 'application/octet-stream',
      'Content-Disposition': `${show ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
    });
    res.sendFile(f.file);
  }

  @Patch('items/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateItemDto, @CurrentUser() user: User) {
    return this.drive.update(id, dto, user);
  }

  @Delete('items/:id')
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.drive.remove(id, user);
  }

  @Get('items/:id/shares')
  shares(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.drive.listShares(id, user);
  }

  @Post('items/:id/shares')
  share(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ShareDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.drive.share(id, dto, user, scope);
  }

  @Delete('shares/:id')
  @HttpCode(204)
  unshare(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User) {
    return this.drive.unshare(id, user);
  }
}
