import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Parish } from '../../entities/parish.entity';
import { Community } from '../../entities/community.entity';
import { AccessScopeService } from './access-scope.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Parish, Community])],
  providers: [AccessScopeService],
  exports: [AccessScopeService],
})
export class AccessModule {}
