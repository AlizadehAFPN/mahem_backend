import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReportDto } from './dto/create-report.dto';
import { FindAdminReportsDto } from './dto/find-admin-reports.dto';
import { UpdateReportStatusDto } from './dto/update-report-status.dto';

const listInclude = {
  advertisement: { select: { id: true, title: true, userId: true } },
  reporter: { select: { id: true, username: true, mobile: true } },
} as const;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    advertisementId: string,
    reporterId: string,
    dto: CreateReportDto,
  ) {
    const advertisement = await this.prisma.advertisement.findUnique({
      where: { id: advertisementId },
      select: { id: true },
    });
    if (!advertisement) {
      throw new NotFoundException('Advertisement not found');
    }

    return this.prisma.report.create({
      data: { ...dto, advertisementId, reporterId },
    });
  }

  async adminFindAll({
    status,
    advertisementId,
    page = 1,
    limit = 20,
  }: FindAdminReportsDto) {
    const where = {
      ...(status ? { status } : {}),
      ...(advertisementId ? { advertisementId } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        include: listInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.report.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async updateStatus(id: string, dto: UpdateReportStatusDto) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) {
      throw new NotFoundException('Report not found');
    }

    return this.prisma.report.update({
      where: { id },
      data: { status: dto.status },
      include: listInclude,
    });
  }
}
