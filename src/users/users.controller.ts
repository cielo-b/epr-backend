import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { UsersService } from './users.service';
import { PeopleService } from './people.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ChangePasswordDto, UpdateMeDto } from './dto/update-me.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { User, UserRole } from '../entities/user.entity';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';
import { dataPath } from '../common/paths';

const uploadDir = dataPath('uploads', 'avatars');
fs.mkdirSync(uploadDir, { recursive: true });

const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const avatarUpload = FileInterceptor('file', {
  storage: diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${IMAGE_TYPES[file.mimetype]}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    IMAGE_TYPES[file.mimetype] ? cb(null, true) : cb(new BadRequestException('Only JPEG, PNG or WebP images'), false),
});

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly people_: PeopleService,
  ) {}

  // ------------------------------------------------ self-service (any logged-in user)

  @Get('me')
  @ApiOperation({ summary: 'My own account' })
  me(@CurrentUser() user: User) {
    return this.usersService.findOne(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update my name' })
  updateMe(@CurrentUser() user: User, @Body() dto: UpdateMeDto) {
    return this.usersService.updateMe(user.id, dto);
  }

  @Post('me/password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change my password (needs the current password)' })
  changePassword(@CurrentUser() user: User, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(user.id, dto);
  }

  @Post('profile-image')
  @UseInterceptors(avatarUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiOperation({ summary: 'Upload my profile image (JPEG/PNG/WebP, max 2 MB)' })
  uploadProfileImage(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: User) {
    if (!file) throw new BadRequestException('No image uploaded');
    return this.usersService.updateAvatar(user.id, `/uploads/avatars/${file.filename}`);
  }

  @Get('people')
  @RequirePermission(R.USERS, A.VIEW)
  @ApiOperation({ summary: 'Active accounts in a presbytery, parish or community, for choosing leaders' })
  people(
    @Scope() scope: AccessScope,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('parishId') parishId?: string,
    @Query('communityId') communityId?: string,
    @Query('q') q?: string,
  ) {
    return this.people_.find(scope, { presbyteryId, parishId, communityId }, q);
  }

  @Get('directory')
  @ApiOperation({ summary: 'Names of active users (for chat); no contact details' })
  directory() {
    return this.usersService.directory();
  }

  // ------------------------------------------------ administration

  @Post()
  @RequirePermission(R.USERS, A.CREATE)
  @ApiOperation({ summary: 'Create a user in your part of the church' })
  create(@Body() dto: CreateUserDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.usersService.create(dto, user, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.USERS, A.VIEW)
  @ApiOperation({ summary: 'Users in your part of the church' })
  findAll(@Scope() scope: AccessScope, @List() list: ListQuery) {
    return this.usersService.findAll(scope, list);
  }

  @Get('role/:role')
  @RequirePermission(R.USERS, A.VIEW)
  @ApiOperation({ summary: 'Users with a given role, in your part of the church' })
  getUsersByRole(@Param('role') role: UserRole, @Scope() scope: AccessScope) {
    return this.usersService.getUsersByRole(role, scope);
  }

  @Get(':id')
  @RequirePermission(R.USERS, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.usersService.findOneScoped(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.USERS, A.UPDATE)
  @ApiOperation({ summary: 'Update a user (role changes limited to your own level and below)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: User,
    @Scope() scope: AccessScope,
  ) {
    return this.usersService.update(id, dto, user, scope);
  }

  @Delete(':id')
  @RequirePermission(R.USERS, A.DELETE)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.usersService.remove(id, user, scope);
  }
}
