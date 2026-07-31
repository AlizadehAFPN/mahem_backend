import { PrismaPg } from '@prisma/adapter-pg';
import { CategoryType, PrismaClient, Role } from '../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// Source of truth: /Users/wallex/mahem/src/utiles/cities.ts — this app only
// serves Golestan province, so these 30 towns are the complete, exact list
// (no other cities should exist). Coordinates are each town's center
// (verified against Wikipedia/geonames) — used to open the تخفیف‌یاب map
// directly on the user's city instead of a hardcoded default (see
// DiscountMapScreen in the RN app).
const cities: {name: string; lat: number; lng: number}[] = [
  {name: 'گرگان', lat: 36.8417, lng: 54.4436},
  {name: 'جلین', lat: 36.85361, lng: 54.53389},
  {name: 'بندرگز', lat: 36.77389, lng: 53.94806},
  {name: 'نوکنده', lat: 36.73778, lng: 53.90917},
  {name: 'کردکوی', lat: 36.79194, lng: 54.11333},
  {name: 'بندرترکمن', lat: 36.90139, lng: 54.07361},
  {name: 'فراغی', lat: 37.52833, lng: 55.59417},
  {name: 'علی اباد', lat: 36.9075, lng: 54.86667},
  {name: 'مزرعه', lat: 36.95306, lng: 54.85889},
  {name: 'سنگدوین', lat: 36.9975, lng: 54.85639},
  {name: 'فاضل آباد', lat: 36.89833, lng: 54.75083},
  {name: 'سرخنکلاته', lat: 36.89139, lng: 54.56889},
  {name: 'قرق', lat: 36.89, lng: 54.71222},
  {name: 'اینچه برون', lat: 37.45444, lng: 54.71778},
  {name: 'گنبدکاووس', lat: 37.24361, lng: 55.16583},
  {name: 'مینودشت', lat: 37.23056, lng: 55.37361},
  {name: 'انبارآلوم', lat: 37.13306, lng: 54.62111},
  {name: 'آق قلا', lat: 37.01389, lng: 54.45694},
  {name: 'کلاله', lat: 37.37889, lng: 55.48889},
  {name: 'نوده خاندوز', lat: 37.07639, lng: 55.26333},
  {name: 'آزادشهر', lat: 37.08694, lng: 55.17417},
  {name: 'نگین شهر', lat: 37.13833, lng: 55.16361},
  {name: 'خان ببین', lat: 37.00972, lng: 54.98583},
  {name: 'رامیان', lat: 37.01472, lng: 55.14056},
  {name: 'دلند', lat: 37.034008, lng: 55.04071},
  {name: 'تاتارعلیا', lat: 37.11056, lng: 55.04667},
  {name: 'مراوه', lat: 37.90306, lng: 55.95667},
  {name: 'گمیش تپه', lat: 37.07, lng: 54.07694},
  {name: 'سیمین شهر', lat: 37.01139, lng: 54.23167},
  {name: 'گالیکش', lat: 37.27278, lng: 55.43278},
];

interface CategoryNode {
  title: string;
  subCategories?: CategoryNode[];
  // Posting fee in Toman, only ever set on a root node (see
  // Category.adFeeToman / AdvertisementsService.resolveAdFeeToman).
  adFeeToman?: number;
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
    // Figma's "ثبت آگهی- استخدامی2" step: "هزینه ثبت 7000 تومان — ثبت در
    // زیر مجموعه استخدامی و تخفیف یاب رایگان نیست".
    adFeeToman: 7000,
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
  // Free to post, with or without a storefront — the Figma "ثبت آگهی-
  // تخفیف یاب" frame says "ثبت رایگان آگهی" and the discount feed is meant
  // to fill up, so no adFeeToman here. (The store-owner fee waiver in
  // AdvertisementsService.create still stands in case a fee is ever put
  // back on this root from the admin panel.)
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
  // Source of truth for these 6: Figma's "دسته بندی" (browse) flow —
  // node ids 106:6829/6896/6955/7014/7127/7193/7078/7504/7552/7279/7382/
  // 7448/7618/7696/7762/8354 in file iawujXTbdgubSsg4oHri5E. Originally
  // seeded flat because the ad-posting flow's own Figma selection never
  // showed subcategory screens for them; the browse flow reuses the exact
  // same Category tree (see EmployeeScreen/EmployeeCategoryScreen), so
  // that flat shape was actually incomplete — these do have real
  // subcategory depth, and expanding it here also makes the ad-posting
  // wizard drill into them (CreateAdsSubcategoryScreen is fully generic).
  {
    title: 'لوازم الکترونیکی',
    subCategories: [
      {
        title: 'موبایل و تبلت',
        subCategories: [
          { title: 'گوشی موبایل' },
          { title: 'تبلت' },
          { title: 'لوازم جانبی موبایل و تبلت' },
          { title: 'تلفن رومیزی و سیم کارت' },
        ],
      },
      {
        title: 'رایانه و اینترنت',
        subCategories: [
          { title: 'کامپیوتر رومیزی / لپ تاپ' },
          { title: 'قطعات و لوازم جانبی کامپیوتر' },
          { title: 'پرینتر / اسکنر / کپی و فکس' },
          { title: 'مودم و تجهیزات شبکه' },
        ],
      },
      {
        title: 'صوتی و تصویری',
        subCategories: [
          { title: 'دوربین عکاسی و فیلم برداری' },
          { title: 'سیستم صوتی' },
          { title: 'تلویزیون و پرژکتور' },
          { title: 'ویدیو و پخش کننده DVD' },
          { title: 'سایر' },
        ],
      },
      { title: 'کنسول بازی و بازی های آنلاین' },
      { title: 'سایر' },
    ],
  },
  {
    title: 'لوازم خانگی',
    subCategories: [
      {
        title: 'وسایل آشپزخانه',
        subCategories: [
          { title: 'یخچال و فریزر' },
          { title: 'مایکروویو و گاز' },
          { title: 'ماشین لباسشویی' },
          { title: 'وسایل آشپزی و غذاخوری' },
          { title: 'ماشین ظرفشویی و خشک کننده' },
          { title: 'سایر' },
        ],
      },
      {
        title: 'وسایل و تزیینات خانه',
        subCategories: [
          { title: 'فرش / گلیم' },
          { title: 'مبلمان / میز / صندلی' },
          { title: 'لوستر / لوازم روشنایی' },
          { title: 'کمد و بوفه / کابینت' },
          { title: 'پرده / رومیزی' },
          { title: 'تخت / سرویس خواب' },
          { title: 'دکوری / آثار هنری' },
          { title: 'میز تلویزیون' },
          { title: 'سیستم گرمایشی و سرمایشی' },
          { title: 'سایر' },
        ],
      },
    ],
  },
  {
    title: 'خدمات',
    subCategories: [
      { title: 'پذیرایی مجالس و مراسم' },
      { title: 'آرایشگری و زیبایی' },
      { title: 'نظافت و خدمات منزل' },
      { title: 'اسباب کشی و حمل و نقل' },
      { title: 'پرستاری و درمانی' },
      { title: 'خدمات ساختمانی و دکوراسیون' },
      { title: 'تعمیرات و تعمیرگاه' },
      {
        title: 'آموزشی',
        subCategories: [
          { title: 'زبان خارجی' },
          { title: 'دروس مدرسه و دانشگاه' },
          { title: 'نرم افزار' },
          { title: 'هنری' },
          { title: 'ورزشی' },
          { title: 'مشاور تحصیلی' },
        ],
      },
      {
        title: 'خدمات کامپیوتر و موبایل',
        subCategories: [
          { title: 'طراحی سایت و فروش دامنه' },
          { title: 'خدمات پهنای باند اینترنت' },
          { title: 'خدمات نرم افزار و سخت افزار کامپیوتر' },
          { title: 'تعمیرات نرم افزار و سخت افزار موبایل' },
        ],
      },
      { title: 'ترجمه و تایپ' },
      { title: 'مالی و حسابداری و بیمه' },
      { title: 'طراحی گرافیک و چاپ' },
      { title: 'سایر' },
    ],
  },
  {
    title: 'تجهیزات و عمده فروشی',
    subCategories: [
      {
        title: 'ماشین آلات و تجهیزات',
        subCategories: [
          { title: 'فروشگاه و مغازه' },
          { title: 'آرایشگری و سالن های زیبایی' },
          { title: 'دفتر کار' },
          { title: 'صنعتی' },
          { title: 'کافی شاپ و رستوران' },
          { title: 'سایر' },
        ],
      },
      { title: 'عمده فروشی' },
    ],
  },
  {
    title: 'سرگرمی و فراغت',
    subCategories: [
      { title: 'دوچرخه، اسکیت و اسکوتر' },
      { title: 'ورزش و تناسب اندام' },
      { title: 'تور مسافرتی و چارتر' },
      { title: 'سرگرمی و اسباب بازی' },
      {
        title: 'آلات موسیقی',
        subCategories: [
          { title: 'پیانو، کیبورد و آکاردیون' },
          { title: 'سازهای بادی' },
          { title: 'گیتار، بیس و آمپلی فایر' },
          { title: 'درام و پرکاشن' },
          { title: 'ویولن' },
          { title: 'سنتی' },
        ],
      },
      {
        title: 'کتاب و لوازم التحریر',
        subCategories: [
          { title: 'آموزشی' },
          { title: 'مذهبی' },
          { title: 'تاریخی' },
          { title: 'ادبی' },
          { title: 'مجله' },
          { title: 'سایر' },
        ],
      },
      { title: 'حیوانات و لوازم' },
      { title: 'سایر' },
    ],
  },
  {
    title: 'وسایل شخصی',
    subCategories: [
      { title: 'لباس، کیف و کفش' },
      { title: 'زیورآلات و بدلیجات و ساعت' },
      { title: 'آرایشی و بهداشتی و درمانی' },
      { title: 'لباس و لوازم بچه و اسباب بازی' },
      { title: 'سایر' },
    ],
  },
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
  adsCreator: ['شخصی', 'مشاور املاک'],
  suburb: ['هست', 'نیست'],
  elevator: ['دارد', 'ندارد'],
  parking: ['دارد', 'ندارد'],
  floor: ['زیرزمین', 'همکف', 'یک', 'دو', 'سه', 'چهار', 'پنج یا بیشتر'],
  // تعداد اتاق — shown alongside متراژ/قیمت on residential/office estate
  // forms; distinct from `floor` (طبقه).
  rooms: ['بدون اتاق', 'یک', 'دو', 'سه', 'چهار یا بیشتر'],
  price: ['قیمت مورد نظر', 'مجانی', 'توافقی (تماس بگیرید)', 'برای معاوضه'],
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
  carAdsCreator: ['شخصی', 'شرکت'],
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
// `order` is each node's index among its siblings in the array above, which
// is itself the Figma design's category ordering (see the source-of-truth
// comments on adCategoryTree/offerCategories/businessCategoryNames) — so
// preserving array order here is what keeps the app's category lists
// matching Figma instead of falling back to alphabetical.
async function seedCategoryTree(
  nodes: CategoryNode[],
  type: CategoryType,
  parentId: string | null,
  parentSlug: string,
) {
  for (const [order, node] of nodes.entries()) {
    const ownSlugPart = slugify(node.title);
    const slug = parentSlug ? `${parentSlug}-${ownSlugPart}` : ownSlugPart;

    const adFeeToman = node.adFeeToman ?? null;
    const category = await prisma.category.upsert({
      where: { slug },
      update: { name: node.title, type, parentId, adFeeToman, order },
      create: { name: node.title, slug, type, parentId, adFeeToman, order },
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
  // Cities/categories are upserted by slug (never deleted first) so their
  // ids are stable across re-runs of this script. A previous version of
  // this seed wiped and recreated both tables on every run — harmless for
  // the DB itself (everything referencing them was cascade-deleted first),
  // but it silently regenerated every city/category id each time, breaking
  // any id a client had already cached (e.g. the RN app persists the user's
  // selected cityId via redux-persist — a reseed made that id point at
  // nothing, and city-scoped queries like banners/ads went silently empty).
  for (const { name, lat, lng } of cities) {
    const slug = slugify(name);
    await prisma.city.upsert({
      where: { slug },
      update: { name, lat, lng },
      create: { name, slug, lat, lng },
    });
  }

  // Re-running this seed is one of the two ways the city list changes in
  // practice (the other being the admin panel, which bumps this itself —
  // see CitiesService.bumpVersion). Clients cache the list locally and only
  // refetch when this counter has moved.
  await prisma.cityVersion.upsert({
    where: { id: 1 },
    create: { id: 1, version: 1 },
    update: { version: { increment: 1 } },
  });

  await seedCategoryTree(adCategoryTree, CategoryType.GENERAL, null, '');

  for (const [order, name] of businessCategoryNames.entries()) {
    const slug = slugify(name);
    await prisma.category.upsert({
      where: { slug },
      update: { name, type: CategoryType.JOB, order },
      create: { name, slug, type: CategoryType.JOB, order },
    });
  }

  console.log(
    `Seeded ${cities.length} cities, ${countTree(adCategoryTree)} general categories (up to 3 levels), ${businessCategoryNames.length} business/job categories.`,
  );

  // Re-running this seed is one of the two ways the category tree changes
  // in practice (the other being the admin panel, which bumps this itself —
  // see CategoriesService.bumpVersion). Clients cache the tree locally and
  // only refetch when this counter has moved, so a seed run that edits
  // names/order/adFeeToman must bump it too, even though every upsert here
  // bypasses CategoriesService entirely.
  await prisma.categoryVersion.upsert({
    where: { id: 1 },
    create: { id: 1, version: 1 },
    update: { version: { increment: 1 } },
  });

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

  // Same reasoning as cityVersion/categoryVersion above — this seed's
  // upserts bypass AttributeOptionsService.bumpVersion entirely.
  await prisma.attributeOptionVersion.upsert({
    where: { id: 1 },
    create: { id: 1, version: 1 },
    update: { version: { increment: 1 } },
  });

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
