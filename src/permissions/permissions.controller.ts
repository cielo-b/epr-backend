import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionsService } from './permissions.service';
import { BulkCreatePermissionsDto, CreatePermissionDto, UpdatePermissionDto } from './dto/permission.dto';
import { User, UserRole } from '../entities/user.entity';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

/** Extra per-user grants. Only the system administrator can change them. */
@ApiTags('Permissions')
@ApiBearerAuth()
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get('me')
  @ApiOperation({ summary: 'What the logged-in user may do, by resource' })
  me(@CurrentUser() user: User) {
    return this.permissionsService.effective(user);
  }

  @Get('user/:userId')
  getUserPermissions(@Param('userId', ParseUUIDPipe) userId: string, @CurrentUser() user: User) {
    if (user.id !== userId && user.role !== UserRole.SUPERADMIN) throw new ForbiddenException();
    return this.permissionsService.getUserPermissions(userId);
  }

  @Post()
  @Roles(UserRole.SUPERADMIN)
  create(@Body() dto: CreatePermissionDto, @CurrentUser() user: User) {
    return this.permissionsService.create(dto, user.id);
  }

  @Post('bulk')
  @Roles(UserRole.SUPERADMIN)
  bulkCreate(@Body() dto: BulkCreatePermissionsDto, @CurrentUser() user: User) {
    return this.permissionsService.bulkCreate(dto, user.id);
  }

  @Patch(':id')
  @Roles(UserRole.SUPERADMIN)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePermissionDto) {
    return this.permissionsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.SUPERADMIN)
  async delete(@Param('id', ParseUUIDPipe) id: string) {
    await this.permissionsService.delete(id);
    return { message: 'Permission deleted successfully' };
  }

  @Delete('user/:userId')
  @Roles(UserRole.SUPERADMIN)
  async deleteAllUserPermissions(@Param('userId', ParseUUIDPipe) userId: string) {
    await this.permissionsService.deleteAllUserPermissions(userId);
    return { message: 'All user permissions deleted successfully' };
  }
}
