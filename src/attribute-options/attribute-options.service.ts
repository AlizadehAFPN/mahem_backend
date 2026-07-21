import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAttributeOptionDto } from './dto/create-attribute-option.dto';
import { UpdateAttributeOptionDto } from './dto/update-attribute-option.dto';

@Injectable()
export class AttributeOptionsService {
  constructor(private readonly prisma: PrismaService) {}

  findActive(groupKey?: string) {
    return this.prisma.attributeOption.findMany({
      where: { isActive: true, ...(groupKey ? { groupKey } : {}) },
      orderBy: [{ order: 'asc' }, { label: 'asc' }],
    });
  }

  // Admin: includes inactive options so they can be re-enabled instead of
  // only ever being re-created.
  findAll(groupKey?: string) {
    return this.prisma.attributeOption.findMany({
      where: groupKey ? { groupKey } : undefined,
      orderBy: [{ groupKey: 'asc' }, { order: 'asc' }, { label: 'asc' }],
    });
  }

  async groups() {
    const rows = await this.prisma.attributeOption.groupBy({
      by: ['groupKey'],
      _count: { _all: true },
    });
    return rows.map(row => ({ groupKey: row.groupKey, count: row._count._all }));
  }

  async findOne(id: string) {
    const option = await this.prisma.attributeOption.findUnique({ where: { id } });
    if (!option) {
      throw new NotFoundException('Attribute option not found');
    }
    return option;
  }

  create(dto: CreateAttributeOptionDto) {
    return this.prisma.attributeOption.create({ data: dto });
  }

  async update(id: string, dto: UpdateAttributeOptionDto) {
    await this.findOne(id);
    return this.prisma.attributeOption.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.attributeOption.delete({ where: { id } });
  }
}
