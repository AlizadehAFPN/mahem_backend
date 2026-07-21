import { PrismaPg } from '@prisma/adapter-pg';
import { CategoryType, PrismaClient, Role } from '../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// Source of truth: /Users/wallex/mahem/src/utiles/cities.ts — this app only
// serves Golestan province, so these 30 towns are the complete, exact list
// (no other cities should exist).
const cityNames = [
  'گرگان',
  'جلین',
  'بندرگز',
  'نوکنده',
  'کردکوی',
  'بندرترکمن',
  'فراغی',
  'علی اباد',
  'مزرعه',
  'سنگدوین',
  'فاضل آباد',
  'سرخنکلاته',
  'قرق',
  'اینچه برون',
  'گنبدکاووس',
  'مینودشت',
  'انبارآلوم',
  'آق قلا',
  'کلاله',
  'نوده خاندوز',
  'آزادشهر',
  'نگین شهر',
  'خان ببین',
  'رامیان',
  'دلند',
  'تاتارعلیا',
  'مراوه',
  'گمیش تپه',
  'سیمین شهر',
  'گالیکش',
];

interface CategoryNode {
  title: string;
  subCategories?: CategoryNode[];
}

// Source of truth: /Users/wallex/mahem/src/utiles/data.ts's `offerCategories`
// — reused verbatim as تخفیف یاب's children, exactly like the mobile app does.
const offerCategories: CategoryNode[] = [
  { title: 'تخفیف اخر هفته' },
  { title: 'رستوران و کافی شاپ' },
  { title: 'آرایشی و بهداشتی' },
  { title: 'سلامتی و پزشکی' },
  { title: 'تفریحی ورزشی' },
  { title: 'لوازم جانبی' },
  { title: 'لوازم خودرو و ابزار' },
  { title: 'زیورآلات' },
  { title: 'ظروف و ابزار آشپزخانه و خانه' },
  { title: 'آموزش' },
  { title: 'هنر و تیاتر' },
  { title: 'خدمات' },
  { title: 'هتل و سفر' },
  { title: 'لوازم سفر' },
  { title: 'پوشاک' },
  { title: 'لوازم تحریر' },
  { title: 'سایر' },
];

// Source of truth: /Users/wallex/mahem/src/utiles/data.ts's `adsCategory` —
// the real, up-to-3-level advertisement category tree (GENERAL type).
const adCategoryTree: CategoryNode[] = [
  {
    title: 'استخدامی',
    subCategories: [
      { title: 'فنی / مهندسی' },
      { title: 'منشی' },
      { title: 'پزشک / پرستار' },
      { title: 'اداری / مدیریت' },
      { title: 'آموزش(مدرس)' },
      { title: 'مالی و حسابداری / حقوقی' },
      { title: 'فروشنده / بازاریاب' },
      { title: 'سرایدار / نظافت / نگهبانی' },
      { title: 'رستوران / صندوقدار' },
      { title: 'کارهای ساختمانی' },
      { title: 'هنری / رسانه / تبلیغات' },
      { title: 'زیبایی / بهداشتی / درمانی' },
      { title: 'رایانه / فناوری اطلاعات' },
      { title: 'حمل و نقل / باربری' },
      { title: 'سایر' },
    ],
  },
  { title: 'تخفیف یاب', subCategories: offerCategories },
  {
    title: 'املاک',
    subCategories: [
      {
        title: 'فروش مسکونی',
        subCategories: [
          { title: 'آپارتمان' },
          { title: 'خانه و ویلا' },
          { title: 'زمین' },
        ],
      },
      {
        title: 'رهن و اجاره مسکونی',
        subCategories: [{ title: 'آپارتمان' }, { title: 'خانه و ویلا' }],
      },
      {
        title: 'فروش اداری و تجاری',
        subCategories: [
          { title: 'مغازه / غرفه' },
          { title: 'دفتر کار / واحد اداری / مطب' },
          { title: 'صنعتی / تجاری' },
        ],
      },
      {
        title: 'رهن و اجاره اداری و تجاری',
        subCategories: [
          { title: 'مغازه / غرفه' },
          { title: 'دفتر کار / واحد اداری / مطب' },
          { title: 'صنعتی / تجاری' },
        ],
      },
      { title: 'عقد مشارکت / امور مالی و حقوقی' },
      { title: 'خرید / فروش / اجاره زمین کشاورزی و باغ' },
    ],
  },
  {
    title: 'وسایل نقلیه',
    subCategories: [
      { title: 'خودرو سواری' },
      { title: 'سنگین و نیمه سنگین' },
      { title: 'موتور سیکلت و لوازم جانبی' },
      { title: 'قطعات یدکی و لوازم جانبی خودرو' },
      { title: 'ماشین الات کشاورزی و عمرانی' },
      { title: 'سایر' },
    ],
  },
  { title: 'لوازم الکترونیکی' },
  { title: 'لوازم خانگی' },
  { title: 'خدمات' },
  { title: 'تجهیزات و عمده فروشی' },
  { title: 'سرگرمی و فراغت' },
  { title: 'وسایل شخصی' },
];

// Source of truth: /Users/wallex/mahem/src/utiles/data.ts's `jobsClasess` —
// business/trade-directory categories (JOB type; flat, no sub-levels). Used
// by the "مشاغل" business-directory feature, not employee hiring (that's the
// 'استخدامی' branch above, under GENERAL ads).
const businessCategoryNames = [
  'بهداشت و درمان',
  'بازرگانی و تجارت',
  'اتومبیل',
  'آرایش و پیرایش',
  'مراکز تحصیلی',
  'آموزشگاه هنری',
  'آموزشگاه ورزشی',
  'آموزش و پژوهش',
  'خدمات مجلس',
  'کامپیوتر و موبایل',
  'جواهرات و بدلیجات',
  'پوشاک',
  'ساختمان',
  'کشاورزی دامپروری',
  'خدمات اجتماعی',
  'چاپ و تبلیغات',
  'سایر خدمات',
  'صنعت',
  'صنایع غذایی',
  'دکوراسیون داخلی',
];

// Source of truth: /Users/wallex/mahem/src/components/picker/option-types.ts —
// the single-select lists used by the ad-creation forms (car brand/model,
// chassis type, floor, etc.), reseeded verbatim as AttributeOption rows so
// they become admin-manageable instead of hardcoded in the app. groupKey
// matches the form field name; order preserves the original list order.
const attributeOptionGroups: Record<string, string[]> = {
  adsType: ['فروشی', 'اجاره ای', 'درخواستی'],
  contractType: ['تمام وقت', 'پاره وقت', 'مشاوره ای', 'پروژه ای'],
  education: [
    'زیر دیپلم',
    'دیپلم',
    'کاردانی',
    'کارشناسی',
    'کارشناسی ارشد',
    'دکتری و بالاتر',
  ],
  adsCreator: ['شخصی', 'املاک'],
  suburb: ['هست', 'نیست'],
  elevator: ['دارد', 'ندارد'],
  parking: ['دارد', 'ندارد'],
  floor: ['زیرزمین', 'همکف', 'یک', 'دو', 'سه', 'چهار', 'پنج یا بیشتر'],
  price: ['قیمت مورد نظر', 'مجانی', 'توافقی (تماس بگیرید)'],
  brand: [
    'آیودی',
    'آریسان',
    'آریو(زوتی)',
    'آلفا رومیو',
    'اپل',
    'ام جی',
    'ام وی ام',
    'ایسوزو',
    'بایک',
    'برلیانس',
    'بسترن',
    'بنز',
    'بی ام و',
    'بی وای دی',
    'پاژن',
    'پراید',
    'پرتون',
    'پژو',
    'پورشه',
    'پیکان',
    'تویوتا',
    'تیبا',
    'جک',
    'جیپ',
    'جیلی',
    'چانگان',
    'چری',
    'دانگ فنگ (اچ سی کراس)',
    'دنا',
    'دوو',
    'دی اس',
    'رانا',
    'رنو',
    'سانگ یانگ',
    'ساینا',
    'سمند',
    'سوبارو',
    'سوزوکی',
    'سیتروین',
    'فاو',
    'فولکس واگن',
    'فیات',
    'کاپرا',
    'کارا',
    'کیا',
    'گریت وال',
    'لکسوس',
    'لند مارک',
    'لندور',
    'لیفان',
    'مازراتی',
    'مزدا',
    'میتسوبیشی',
    'نیسان',
    'ولوو',
    'هایما',
    'هوندا',
    'هیوندای',
    'دیگر',
  ],
  chassi: [
    'سدان(سواری)',
    'هاچ بک',
    'شاسی بلند',
    'وانت',
    'ون',
    'کوپه/کروک',
    'استیشن',
    'دیگر',
  ],
  payType: ['نقدی', 'اقساطی'],
  carAdsCreator: ['شخصی', 'شرکتی'],
  image: ['بله', 'خیر'],
};

function slugify(text: string): string {
  return text
    .trim()
    .replace(/[/()،]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/[^؀-ۿa-zA-Z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

// Recursively upserts a category tree. Slugs are prefixed with the parent's
// slug (e.g. "real-estate-for-sale-residential-apartment") since the same
// leaf title (e.g. "آپارتمان") legitimately repeats under different parents
// in this data, and Category.slug must be globally unique.
async function seedCategoryTree(
  nodes: CategoryNode[],
  type: CategoryType,
  parentId: string | null,
  parentSlug: string,
) {
  for (const node of nodes) {
    const ownSlugPart = slugify(node.title);
    const slug = parentSlug ? `${parentSlug}-${ownSlugPart}` : ownSlugPart;

    const category = await prisma.category.upsert({
      where: { slug },
      update: { name: node.title, type, parentId },
      create: { name: node.title, slug, type, parentId },
    });

    if (node.subCategories?.length) {
      await seedCategoryTree(node.subCategories, type, category.id, slug);
    }
  }
}

function countTree(nodes: CategoryNode[]): number {
  return nodes.reduce(
    (sum, node) => sum + 1 + (node.subCategories ? countTree(node.subCategories) : 0),
    0,
  );
}

async function main() {
  // Reference data (cities/categories) is being replaced wholesale with the
  // app's real data, not merged with prior placeholder seeds — listings and
  // users' city references are cleared first since both tables are FKs.
  // Deleted in FK-dependency order: messages/conversations and reports
  // reference advertisements, store offers reference stores, banners and
  // splash screens reference cities directly.
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.report.deleteMany();
  await prisma.bookmark.deleteMany();
  await prisma.storeOffer.deleteMany();
  await prisma.advertisement.deleteMany();
  await prisma.store.deleteMany();
  await prisma.job.deleteMany();
  await prisma.banner.deleteMany();
  await prisma.splashScreen.deleteMany();
  await prisma.user.updateMany({ data: { cityId: null } });
  await prisma.category.deleteMany();
  await prisma.city.deleteMany();

  for (const name of cityNames) {
    const slug = slugify(name);
    await prisma.city.upsert({
      where: { slug },
      update: { name },
      create: { name, slug },
    });
  }

  await seedCategoryTree(adCategoryTree, CategoryType.GENERAL, null, '');

  for (const name of businessCategoryNames) {
    const slug = slugify(name);
    await prisma.category.upsert({
      where: { slug },
      update: { name, type: CategoryType.JOB },
      create: { name, slug, type: CategoryType.JOB },
    });
  }

  console.log(
    `Seeded ${cityNames.length} cities, ${countTree(adCategoryTree)} general categories (up to 3 levels), ${businessCategoryNames.length} business/job categories.`,
  );

  // Upserted (not wholesale-replaced like cities/categories above) so any
  // options an admin has already added via the admin panel survive re-runs
  // of this seed script.
  let attributeOptionCount = 0;
  for (const [groupKey, labels] of Object.entries(attributeOptionGroups)) {
    for (const [order, label] of labels.entries()) {
      await prisma.attributeOption.upsert({
        where: { groupKey_label: { groupKey, label } },
        update: { order },
        create: { groupKey, label, order },
      });
      attributeOptionCount += 1;
    }
  }
  console.log(
    `Seeded ${attributeOptionCount} attribute options across ${Object.keys(attributeOptionGroups).length} groups.`,
  );

  const superAdminMobiles = (process.env.SUPER_ADMIN_MOBILES ?? '')
    .split(',')
    .map(mobile => mobile.trim())
    .filter(Boolean);

  for (const mobile of superAdminMobiles) {
    await prisma.user.upsert({
      where: { mobile },
      update: { role: Role.SUPER_ADMIN },
      create: { mobile, role: Role.SUPER_ADMIN },
    });
  }

  if (superAdminMobiles.length > 0) {
    console.log(`Bootstrapped ${superAdminMobiles.length} super admin(s).`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
