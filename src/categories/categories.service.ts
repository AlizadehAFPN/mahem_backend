import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryType } from '../generated/prisma/client';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(type?: CategoryType) {
    return this.prisma.category.findMany({
      where: type ? { type } : undefined,
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  async create(dto: CreateCategoryDto) {
    await this.assertParentExists(dto.parentId, dto.type ?? CategoryType.GENERAL);
    return this.prisma.category.create({ data: dto });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const existing = await this.findOne(id);
    await this.assertParentExists(dto.parentId, dto.type ?? existing.type);
    if (dto.parentId === id) {
      throw new BadRequestException('A category cannot be its own parent');
    }
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.category.delete({ where: { id } });
  }

  // Categories may be nested at most 3 levels deep (group -> category ->
  // subcategory). The new category's depth is parent.depth + 1, so the
  // parent's OWN parent (its grandparent, from the new category's view) must
  // not itself have a parent — otherwise the parent is already at level 3
  // and attaching a child to it would create a forbidden level 4. A parent
  // must also share the same type (GENERAL/JOB) as the category being
  // attached to it, so the two category trees never cross.
  private async assertParentExists(parentId: string | undefined, type: CategoryType) {
    if (!parentId) {
      return;
    }
    const parent = await this.prisma.category.findUnique({
      where: { id: parentId },
      include: { parent: true },
    });
    if (!parent) {
      throw new BadRequestException('parentId does not reference an existing category');
    }
    if (parent.parent?.parentId) {
      throw new BadRequestException(
        'Categories can be nested at most 3 levels deep; the selected parent is already at the maximum depth',
      );
    }
    if (parent.type !== type) {
      throw new BadRequestException(
        "A category's parent must be of the same type (GENERAL/JOB)",
      );
    }
  }
}
