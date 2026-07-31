import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  // Cheap poll target for clients that cache the category tree locally
  // (see the RN app's CategoriesSyncBridge) — bumped by bumpVersion()
  // whenever a category is created/updated/deleted, so a client only
  // refetches the full tree when this number has actually moved.
  async getVersion() {
    const row = await this.prisma.categoryVersion.findUnique({
      where: { id: 1 },
    });
    return { version: row?.version ?? 1 };
  }

  private bumpVersion() {
    return this.prisma.categoryVersion.update({
      where: { id: 1 },
      data: { version: { increment: 1 } },
    });
  }

  async create(dto: CreateCategoryDto) {
    await this.assertParentExists(
      dto.parentId,
      dto.type ?? CategoryType.GENERAL,
    );
    const [category] = await this.prisma.$transaction([
      this.prisma.category.create({ data: dto }),
      this.bumpVersion(),
    ]);
    return category;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const existing = await this.findOne(id);
    await this.assertParentExists(dto.parentId, dto.type ?? existing.type);
    if (dto.parentId === id) {
      throw new BadRequestException('A category cannot be its own parent');
    }
    const [category] = await this.prisma.$transaction([
      this.prisma.category.update({ where: { id }, data: dto }),
      this.bumpVersion(),
    ]);
    return category;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.$transaction([
      this.prisma.category.delete({ where: { id } }),
      this.bumpVersion(),
    ]);
  }

  // Categories may be nested at most 3 levels deep (group -> category ->
  // subcategory). The new category's depth is parent.depth + 1, so the
  // parent's OWN parent (its grandparent, from the new category's view) must
  // not itself have a parent — otherwise the parent is already at level 3
  // and attaching a child to it would create a forbidden level 4. A parent
  // must also share the same type (GENERAL/JOB) as the category being
  // attached to it, so the two category trees never cross.
  private async assertParentExists(
    parentId: string | undefined,
    type: CategoryType,
  ) {
    if (!parentId) {
      return;
    }
    const parent = await this.prisma.category.findUnique({
      where: { id: parentId },
      include: { parent: true },
    });
    if (!parent) {
      throw new BadRequestException(
        'parentId does not reference an existing category',
      );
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
