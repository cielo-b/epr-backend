import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WebEntry } from '../entities/web-entry.entity';
import { WebMessage } from '../entities/web-message.entity';
import { Setting } from '../entities/setting.entity';
import { Presbytery } from '../entities/presbytery.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { Member } from '../entities/member.entity';
import { Clergy } from '../entities/clergy.entity';
import { PublicSiteController, WebsiteController } from './website.controller';
import { WebsiteService } from './website.service';

@Module({
  imports: [TypeOrmModule.forFeature([WebEntry, WebMessage, Setting, Presbytery, Parish, Community, Member, Clergy])],
  controllers: [WebsiteController, PublicSiteController],
  providers: [WebsiteService],
})
export class WebsiteModule {}
