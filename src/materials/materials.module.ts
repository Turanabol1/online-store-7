import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SharedModule } from '../shared/shared.module.js';
import { MaterialEntity } from './entities/material.entity.js';
import { MaterialsController } from './materials.controller.js';
import { MaterialsService } from './materials.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([MaterialEntity]), SharedModule],
  controllers: [MaterialsController],
  providers: [MaterialsService],
  exports: [MaterialsService], // потрібен OrdersModule
})
export class MaterialsModule {}
