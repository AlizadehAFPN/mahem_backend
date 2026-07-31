import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AnalyticsGranularity,
  AnalyticsOverviewDto,
  AnalyticsType,
} from './dto/analytics-overview.dto';

// Iran runs on a fixed +03:30 offset year-round (no DST since 2022), so all
// day/week/month bucketing and the from/to range are resolved against Tehran
// local time using this constant offset.
const TEHRAN_OFFSET = '+03:30';
const TEHRAN_TZ = 'Asia/Tehran';
const DAY_MS = 86_400_000;
const NO_CITY = '__none__';

const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

interface ViewRow {
  createdAt: Date;
  viewerId: string | null;
  cityId: string | null;
}

interface Bucket {
  key: string;
  label: string;
}

@Injectable()
export class AdminAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(dto: AnalyticsOverviewDto) {
    const granularity = dto.granularity ?? 'day';
    const { from, to } = this.resolveRange(dto.from, dto.to, granularity);
    const cityId = dto.cityId?.trim() || undefined;

    const cities = await this.prisma.city.findMany({
      select: { id: true, name: true },
    });
    const cityName = new Map(cities.map((c) => [c.id, c.name]));
    const nameOf = (id: string) =>
      id === NO_CITY ? 'بدون شهر' : (cityName.get(id) ?? 'نامشخص');

    const [viewRows, regUsers, usersTotal, usersGrouped] = await Promise.all([
      this.collectViews(dto.type, from, to, cityId),
      this.prisma.user.findMany({
        where: { createdAt: { gte: from, lte: to }, ...(cityId ? { cityId } : {}) },
        select: { createdAt: true, cityId: true },
      }),
      this.prisma.user.count({ where: cityId ? { cityId } : {} }),
      this.prisma.user.groupBy({
        by: ['cityId'],
        _count: { _all: true },
        where: cityId ? { cityId } : {},
      }),
    ]);

    // ---- Views: time series + per-city + totals (total events & unique viewers)
    const viewSeries = new Map<
      string,
      { label: string; total: number; viewers: Set<string> }
    >();
    const viewByCity = new Map<string, { total: number; viewers: Set<string> }>();
    let viewsTotal = 0;
    const viewsUnique = new Set<string>();

    for (const row of viewRows) {
      const bucket = this.bucketOf(row.createdAt, granularity);
      const sb = viewSeries.get(bucket.key) ?? {
        label: bucket.label,
        total: 0,
        viewers: new Set<string>(),
      };
      sb.total += 1;
      if (row.viewerId) sb.viewers.add(row.viewerId);
      viewSeries.set(bucket.key, sb);

      const ck = row.cityId ?? NO_CITY;
      const cb = viewByCity.get(ck) ?? { total: 0, viewers: new Set<string>() };
      cb.total += 1;
      if (row.viewerId) cb.viewers.add(row.viewerId);
      viewByCity.set(ck, cb);

      viewsTotal += 1;
      if (row.viewerId) viewsUnique.add(row.viewerId);
    }

    // ---- Registrations (new users) in range: time series + per-city + total
    const regSeries = new Map<string, { label: string; count: number }>();
    const regByCity = new Map<string, number>();
    for (const u of regUsers) {
      const bucket = this.bucketOf(u.createdAt, granularity);
      const sb = regSeries.get(bucket.key) ?? { label: bucket.label, count: 0 };
      sb.count += 1;
      regSeries.set(bucket.key, sb);

      const ck = u.cityId ?? NO_CITY;
      regByCity.set(ck, (regByCity.get(ck) ?? 0) + 1);
    }

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      filters: {
        type: dto.type ?? null,
        cityId: cityId ?? null,
        granularity,
      },
      views: {
        total: viewsTotal,
        unique: viewsUnique.size,
        series: [...viewSeries.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, v]) => ({
            key,
            label: v.label,
            total: v.total,
            unique: v.viewers.size,
          })),
        byCity: [...viewByCity.entries()]
          .map(([id, v]) => ({
            cityId: id === NO_CITY ? null : id,
            cityName: nameOf(id),
            total: v.total,
            unique: v.viewers.size,
          }))
          .sort((a, b) => b.total - a.total),
      },
      registrations: {
        total: regUsers.length,
        series: [...regSeries.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, v]) => ({ key, label: v.label, count: v.count })),
        byCity: [...regByCity.entries()]
          .map(([id, count]) => ({
            cityId: id === NO_CITY ? null : id,
            cityName: nameOf(id),
            count,
          }))
          .sort((a, b) => b.count - a.count),
      },
      users: {
        total: usersTotal,
        byCity: usersGrouped
          .map((g) => ({
            cityId: g.cityId,
            cityName: g.cityId ? nameOf(g.cityId) : 'بدون شهر',
            count: g._count._all,
          }))
          .sort((a, b) => b.count - a.count),
      },
    };
  }

  // Pulls one flat row per recorded view for the selected type(s), each
  // carrying its parent listing's cityId so the report can slice by city.
  private async collectViews(
    type: AnalyticsType | undefined,
    from: Date,
    to: Date,
    cityId: string | undefined,
  ): Promise<ViewRow[]> {
    const range = { gte: from, lte: to };
    const rows: ViewRow[] = [];

    if (!type || type === 'advertisement') {
      const found = await this.prisma.advertisementView.findMany({
        where: {
          createdAt: range,
          ...(cityId ? { advertisement: { cityId } } : {}),
        },
        select: {
          createdAt: true,
          viewerId: true,
          advertisement: { select: { cityId: true } },
        },
      });
      for (const r of found) {
        rows.push({
          createdAt: r.createdAt,
          viewerId: r.viewerId,
          cityId: r.advertisement.cityId,
        });
      }
    }

    if (!type || type === 'store') {
      const found = await this.prisma.storeView.findMany({
        where: { createdAt: range, ...(cityId ? { store: { cityId } } : {}) },
        select: {
          createdAt: true,
          viewerId: true,
          store: { select: { cityId: true } },
        },
      });
      for (const r of found) {
        rows.push({
          createdAt: r.createdAt,
          viewerId: r.viewerId,
          cityId: r.store.cityId,
        });
      }
    }

    if (!type || type === 'job') {
      const found = await this.prisma.jobView.findMany({
        where: { createdAt: range, ...(cityId ? { job: { cityId } } : {}) },
        select: {
          createdAt: true,
          viewerId: true,
          job: { select: { cityId: true } },
        },
      });
      for (const r of found) {
        rows.push({
          createdAt: r.createdAt,
          viewerId: r.viewerId,
          cityId: r.job.cityId,
        });
      }
    }

    return rows;
  }

  // Resolves the [from, to] window. Explicit dates are read as whole Tehran
  // days (inclusive); when omitted, a sensible window is chosen from the
  // granularity so the series stays bounded and useful.
  private resolveRange(
    fromStr: string | undefined,
    toStr: string | undefined,
    granularity: AnalyticsGranularity,
  ): { from: Date; to: Date } {
    const to = toStr ? this.endOfTehranDay(toStr) : new Date();
    let from: Date;
    if (fromStr) {
      from = this.startOfTehranDay(fromStr);
    } else {
      const days = granularity === 'month' ? 365 : granularity === 'week' ? 84 : 30;
      from = new Date(to.getTime() - days * DAY_MS);
    }
    return { from, to };
  }

  private startOfTehranDay(dateStr: string): Date {
    return new Date(`${this.datePart(dateStr)}T00:00:00.000${TEHRAN_OFFSET}`);
  }

  private endOfTehranDay(dateStr: string): Date {
    return new Date(`${this.datePart(dateStr)}T23:59:59.999${TEHRAN_OFFSET}`);
  }

  private datePart(dateStr: string): string {
    // Accepts "YYYY-MM-DD" or a full ISO string; we only need the date.
    return dateStr.slice(0, 10);
  }

  // Jalali (year, month, day) of a Date, evaluated in Tehran local time.
  private jalaliParts(date: Date): { jy: number; jm: number; jd: number } {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
      timeZone: TEHRAN_TZ,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date);
    const get = (t: string) =>
      Number(parts.find((p) => p.type === t)?.value ?? '0');
    return { jy: get('year'), jm: get('month'), jd: get('day') };
  }

  // Gregorian (year, month, day) of a Date, evaluated in Tehran local time.
  private tehranYmd(date: Date): { gy: number; gm: number; gd: number } {
    const [gy, gm, gd] = new Intl.DateTimeFormat('en-CA', {
      timeZone: TEHRAN_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .format(date)
      .split('-')
      .map(Number);
    return { gy, gm, gd };
  }

  // Maps a view/registration timestamp to its bucket. Weeks start on Saturday
  // (شنبه) in Tehran; the key is the Gregorian date of that Saturday so buckets
  // sort chronologically, while the label is shown in Jalali.
  private bucketOf(date: Date, granularity: AnalyticsGranularity): Bucket {
    if (granularity === 'month') {
      const { jy, jm } = this.jalaliParts(date);
      return {
        key: `${jy}-${this.pad(jm)}`,
        label: `${PERSIAN_MONTHS[jm - 1]} ${jy}`,
      };
    }

    if (granularity === 'week') {
      const { gy, gm, gd } = this.tehranYmd(date);
      const dayUtc = Date.UTC(gy, gm - 1, gd);
      const dow = new Date(dayUtc).getUTCDay(); // 0=Sun .. 6=Sat
      const daysSinceSat = (dow + 1) % 7;
      const satUtc = dayUtc - daysSinceSat * DAY_MS;
      const sat = new Date(satUtc);
      const sy = sat.getUTCFullYear();
      const sm = sat.getUTCMonth() + 1;
      const sdd = sat.getUTCDate();
      // Format the Saturday at Tehran noon so the Jalali label lands on that day.
      const satNoon = new Date(Date.UTC(sy, sm - 1, sdd, 8, 30));
      const j = this.jalaliParts(satNoon);
      return {
        key: `${sy}-${this.pad(sm)}-${this.pad(sdd)}`,
        label: `${j.jy}/${this.pad(j.jm)}/${this.pad(j.jd)}`,
      };
    }

    const { jy, jm, jd } = this.jalaliParts(date);
    return {
      key: `${jy}-${this.pad(jm)}-${this.pad(jd)}`,
      label: `${jy}/${this.pad(jm)}/${this.pad(jd)}`,
    };
  }

  private pad(n: number): string {
    return String(n).padStart(2, '0');
  }
}
