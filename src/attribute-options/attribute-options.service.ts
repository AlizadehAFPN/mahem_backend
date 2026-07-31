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
    return rows.map((row) => ({
      groupKey: row.groupKey,
      count: row._count._all,
    }));
  }

  async findOne(id: string) {
    const option = await this.prisma.attributeOption.findUnique({
      where: { id },
    });
    if (!option) {
      throw new NotFoundException('Attribute option not found');
    }
    return option;
  }

  // Cheap poll target for clients that cache the full option list locally
  // (see the RN app's AttributeOptionsSyncBridge) — bumped by bumpVersion()
  // whenever an option is created/updated/deleted.
  async getVersion() {
    const row = await this.prisma.attributeOptionVersion.findUnique({
      where: { id: 1 },
    });
    return { version: row?.version ?? 1 };
  }

  private bumpVersion() {
    return this.prisma.attributeOptionVersion.update({
      where: { id: 1 },
      data: { version: { increment: 1 } },
    });
  }

  async create(dto: CreateAttributeOptionDto) {
    const [option] = await this.prisma.$transaction([
      this.prisma.attributeOption.create({ data: dto }),
      this.bumpVersion(),
    ]);
    return option;
  }

  async update(id: string, dto: UpdateAttributeOptionDto) {
    await this.findOne(id);
    const [option] = await this.prisma.$transaction([
      this.prisma.attributeOption.update({ where: { id }, data: dto }),
      this.bumpVersion(),
    ]);
    return option;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.$transaction([
      this.prisma.attributeOption.delete({ where: { id } }),
      this.bumpVersion(),
    ]);
  }
}
