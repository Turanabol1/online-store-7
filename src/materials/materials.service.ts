import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SlugService } from '../shared/slug/slug.service.js';
import type { CreateMaterialDto } from './dto/create-material.dto.js';
import type { UpdateMaterialDto } from './dto/update-material.dto.js';
import { MaterialEntity } from './entities/material.entity.js';

@Injectable()
export class MaterialsService {
  constructor(
    @InjectRepository(MaterialEntity)
    private readonly repository: Repository<MaterialEntity>,
    private readonly slugService: SlugService,
  ) {}

  async findAll(): Promise<MaterialEntity[]> {
    // Сортування за датою створення: найновіші записи — першими
    return this.repository.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<MaterialEntity> {
    const item = await this.repository.findOneBy({ id });
    if (!item) {
      throw new NotFoundException(`Сутність з ID ${id} не знайдена`);
    }
    return item;
  }

  async create(dto: CreateMaterialDto): Promise<MaterialEntity> {
    // create() лише будує об'єкт у пам'яті, а save() виконує INSERT
    const item = this.repository.create({
      title: dto.title,
      price: dto.price,
      unitOfMeasure: dto.unitOfMeasure,
      weightPerUnitKg: dto.weightPerUnitKg,
      isHeavyCargo: dto.isHeavyCargo,
      slug: this.slugService.generateSlug(dto.title),
    });
    return this.repository.save(item);
  }

  async update(id: string, dto: UpdateMaterialDto): Promise<MaterialEntity> {
    const item = await this.findOne(id);
    this.repository.merge(item, dto);

    // slug залежить від title, тому перегенеровуємо його лише коли назва змінилася
    if (dto.title !== undefined) {
      item.slug = this.slugService.generateSlug(dto.title);
    }

    return this.repository.save(item);
  }

  async remove(id: string): Promise<void> {
    // Спершу перевіряємо існування, щоб повернути 404 для невідомого ID
    await this.findOne(id);
    await this.repository.delete(id);
  }
}
