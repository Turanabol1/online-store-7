import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer.js';

// Варіант 6: будівельні матеріали
// Об'єкт замість масиву: так class-validator сам виводить у повідомленні список допустимих значень
export const UnitOfMeasures = { Kg: 'kg', M2: 'm2', M3: 'm3' } as const;
export type UnitOfMeasure = (typeof UnitOfMeasures)[keyof typeof UnitOfMeasures];

@Entity('materials')
export class MaterialEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'varchar', length: 120, unique: true })
  slug: string;

  // decimal(10,2) — грошове значення з двома знаками після коми
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  price: number;

  @Column({ type: 'enum', enum: Object.values(UnitOfMeasures) })
  unitOfMeasure: UnitOfMeasure;

  @Column({ type: 'decimal', precision: 8, scale: 2, transformer: decimalTransformer })
  weightPerUnitKg: number;

  @Column({ type: 'boolean', default: false })
  isHeavyCargo: boolean;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt: Date;
}
