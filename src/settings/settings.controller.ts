import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingsService } from './settings.service';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';

const KEY = /^[A-Z][A-Z0-9_]{1,63}$/;

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  findAll() {
    return this.settingsService.findAll();
  }

  @Get('group/:group')
  findByGroup(@Param('group') group: string) {
    return this.settingsService.getByGroup(group);
  }

  @Get(':key')
  findByKey(@Param('key') key: string) {
    return this.settingsService.findByKey(key);
  }

  @Post()
  @RequirePermission(R.SETTINGS, A.UPDATE)
  @ApiOperation({ summary: 'Update settings in bulk (KEY: value)' })
  updateBulk(@Body() settings: Record<string, unknown>) {
    const entries = Object.entries(settings ?? {});
    if (!entries.length || entries.length > 100) throw new BadRequestException('Send between 1 and 100 settings');
    for (const [key, value] of entries) {
      if (!KEY.test(key)) throw new BadRequestException(`Invalid setting key: ${key}`);
      if (String(typeof value === 'object' ? JSON.stringify(value) : value).length > 5000) {
        throw new BadRequestException(`Setting ${key} is too long`);
      }
    }
    return this.settingsService.updateBulk(settings);
  }

  @Post('initialize')
  @RequirePermission(R.SETTINGS, A.UPDATE)
  initialize() {
    return this.settingsService.initializeDefaults();
  }
}
