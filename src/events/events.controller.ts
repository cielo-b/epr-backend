import { Body, Controller, Delete, Get, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto, RecordAttendanceDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { User } from '../entities/user.entity';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/access/require-permission.decorator';
import { Scope } from '../common/access/scope.decorator';
import { AccessScope } from '../common/access/access-scope.service';
import { PermissionAction as A, PermissionResource as R } from '../entities/user-permission.entity';
import { ApiList, List, ListQuery } from '../common/dto/paging';

const date = (v?: string) => (v ? new Date(v) : undefined);

@ApiTags('Events')
@ApiBearerAuth()
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @RequirePermission(R.EVENTS, A.CREATE)
  create(@Body() dto: CreateEventDto, @CurrentUser() user: User, @Scope() scope: AccessScope) {
    return this.eventsService.create(dto, user, scope);
  }

  @Get()
  @ApiList()
  @RequirePermission(R.EVENTS, A.VIEW)
  findAll(
    @Scope() scope: AccessScope,
    @List() list: ListQuery,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('communityId') communityId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.eventsService.findAll(scope, {
      type, status, parishId, presbyteryId, communityId, startDate: date(startDate), endDate: date(endDate), ...list });
  }

  @Get('upcoming')
  @RequirePermission(R.EVENTS, A.VIEW)
  getUpcoming(@Scope() scope: AccessScope, @Query('limit') limit?: string) {
    return this.eventsService.getUpcoming(scope, Number(limit) || 10);
  }

  @Get('calendar/:year/:month')
  @RequirePermission(R.EVENTS, A.VIEW)
  getCalendar(
    @Scope() scope: AccessScope,
    @Param('year', ParseIntPipe) year: number,
    @Param('month', ParseIntPipe) month: number,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
  ) {
    return this.eventsService.getCalendar(scope, year, month, { parishId, presbyteryId });
  }

  @Get('statistics')
  @RequirePermission(R.EVENTS, A.VIEW)
  getStatistics(
    @Scope() scope: AccessScope,
    @Query('parishId') parishId?: string,
    @Query('presbyteryId') presbyteryId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.eventsService.getStatistics(scope, { parishId, presbyteryId, startDate: date(startDate), endDate: date(endDate) });
  }

  @Get(':id')
  @RequirePermission(R.EVENTS, A.VIEW)
  findOne(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.eventsService.findOne(id, scope);
  }

  @Patch(':id')
  @RequirePermission(R.EVENTS, A.UPDATE)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEventDto, @Scope() scope: AccessScope) {
    return this.eventsService.update(id, dto, scope);
  }

  @Patch(':id/attendance')
  @RequirePermission(R.EVENTS, A.UPDATE)
  recordAttendance(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RecordAttendanceDto, @Scope() scope: AccessScope) {
    return this.eventsService.recordAttendance(id, dto, scope);
  }

  @Delete(':id')
  @RequirePermission(R.EVENTS, A.DELETE)
  remove(@Param('id', ParseUUIDPipe) id: string, @Scope() scope: AccessScope) {
    return this.eventsService.remove(id, scope);
  }
}
