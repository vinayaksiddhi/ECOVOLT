import { PrismaClient, UserRole, VerificationStatus } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

interface CategorySeed {
  name: string;
  slug: string;
  description: string;
  isBatteryCategory: boolean;
  handlingInstructions: string;
  preparationSteps: string;
  disposalRoute: string;
  specialPrecautions: string;
  sortOrder: number;
}

const CATEGORIES: CategorySeed[] = [
  {
    name: 'Laptops',
    slug: 'laptops',
    description: 'Portable personal computers, notebooks, and ultrabooks.',
    isBatteryCategory: false,
    handlingInstructions:
      'Keep the laptop dry and intact; avoid cracking the display panel or puncturing the internal battery pack.',
    preparationSteps:
      'Back up personal data, sign out of accounts, perform a factory reset or secure disk wipe, and remove external USB receivers or SD cards.',
    disposalRoute:
      'Hand over to a verified e-waste recycler supporting laptops for component recovery or refurbishment.',
    specialPrecautions:
      'If the internal lithium-ion battery is swollen or damaged, keep the device uncharged in a cool, ventilated area and disclose the condition in your request.',
    sortOrder: 1,
  },
  {
    name: 'Desktop Computers',
    slug: 'desktop-computers',
    description: 'CPU towers, workstations, all-in-one desktops, and internal PC hardware.',
    isBatteryCategory: false,
    handlingInstructions:
      'Disconnect all power cables before moving; handle heavy chassis carefully to prevent sharp metal edge injuries.',
    preparationSteps:
      'Back up and wipe all internal HDDs/SSDs or remove storage drives if retaining them for security; dust off loose debris.',
    disposalRoute:
      'Schedule a doorstep pickup or facility drop-off with an authorised computer hardware recycler.',
    specialPrecautions:
      'Power supply units (PSUs) contain high-voltage capacitors—do not open PSU enclosures at home.',
    sortOrder: 2,
  },
  {
    name: 'Mobile Phones',
    slug: 'mobile-phones',
    description: 'Smartphones, feature phones, and cellular handsets.',
    isBatteryCategory: false,
    handlingInstructions:
      'Store intact devices away from moisture and heat; do not attempt to pry out sealed non-removable batteries.',
    preparationSteps:
      'Back up contacts/photos, remove SIM and microSD cards, disable device lock/Find My Device, and perform a factory reset.',
    disposalRoute:
      'Drop off or schedule collection through a verified electronics recycler accepting mobile devices.',
    specialPrecautions:
      'Cracked screens can cause glass cuts—place damaged phones inside a protective sleeve or rigid box before handover.',
    sortOrder: 3,
  },
  {
    name: 'Tablets',
    slug: 'tablets',
    description: 'Touchscreen tablets, e-readers, and stylus slates.',
    isBatteryCategory: false,
    handlingInstructions:
      'Avoid bending or applying pressure to the screen or rear casing to protect the internal battery cell.',
    preparationSteps:
      'Sign out of cloud accounts, remove expandable memory cards, and perform a full factory data reset.',
    disposalRoute:
      'Route to a verified recycler equipped for compact consumer electronics and integrated cells.',
    specialPrecautions:
      'Report shattered glass or swollen enclosures in the item condition notes so handlers bring protective packaging.',
    sortOrder: 4,
  },
  {
    name: 'Monitors & Displays',
    slug: 'monitors-displays',
    description: 'LCD, LED, and older CRT computer monitors and small displays.',
    isBatteryCategory: false,
    handlingInstructions:
      'Carry screens upright supporting the frame—never press directly on the LCD/glass panel.',
    preparationSteps:
      'Detach external video/power cables and pack loose stands together; wrap fragile glass panels safely.',
    disposalRoute:
      'Submit for pickup or drop-off with a verified recycler accepting display units.',
    specialPrecautions:
      'Older CCFL-backlit LCDs and CRT monitors may contain mercury or lead glass—never break the screen or dispose of it in municipal bins.',
    sortOrder: 5,
  },
  {
    name: 'Printers & Scanners',
    slug: 'printers-scanners',
    description: 'Inkjet printers, laser printers, multifunction devices, and flatbed scanners.',
    isBatteryCategory: false,
    handlingInstructions:
      'Keep units upright during storage and transport to prevent residual ink or toner leakage.',
    preparationSteps:
      'Remove paper stacks, secure scanner lids, and leave installed cartridges seated or sealed separately in leak-proof bags.',
    disposalRoute:
      'Hand over to an authorised recycler supporting office peripherals and imaging hardware.',
    specialPrecautions:
      'Avoid shaking or opening toner cartridges, as fine toner dust can irritate airways and stain surfaces.',
    sortOrder: 6,
  },
  {
    name: 'Keyboards & Accessories',
    slug: 'keyboards-accessories',
    description: 'Wired/wireless keyboards, mice, webcams, headsets, hubs, and external peripherals.',
    isBatteryCategory: false,
    handlingInstructions:
      'Bundle items cleanly in a box or bag; remove loose AA/AAA dry cells from wireless peripherals before packing.',
    preparationSteps:
      'Remove removable alkaline/rechargeable batteries and route those batteries separately through the battery pathway.',
    disposalRoute:
      'Combine with peripheral drop-off or pickup requests to a verified recycler accepting accessories.',
    specialPrecautions:
      'Wireless mice/keyboards with built-in non-removable rechargeable cells should be flagged in the description.',
    sortOrder: 7,
  },
  {
    name: 'Chargers & Cables',
    slug: 'chargers-cables',
    description: 'Laptop power adapters, USB chargers, extension cords, HDMI/data cables, and wall warts.',
    isBatteryCategory: false,
    handlingInstructions:
      'Coil cables loosely without tight kinks; keep frayed/exposed wiring wrapped with insulating tape.',
    preparationSteps:
      'Unplug all adapters, separate heavily frayed power bricks, and pack cables in a dry container.',
    disposalRoute:
      'Deliver to a verified collection partner for copper and plastic recovery.',
    specialPrecautions:
      'Do not strip insulation or burn cables to extract copper—burning releases toxic fumes.',
    sortOrder: 8,
  },
  {
    name: 'Batteries & Power Banks',
    slug: 'batteries-power-banks',
    description:
      'Portable power banks, laptop battery packs, lithium-ion cells, and rechargeable household batteries requiring a separate battery disposal pathway.',
    isBatteryCategory: true,
    handlingInstructions:
      'SEPARATE BATTERY PATHWAY: Keep batteries completely separated from general e-waste and metal objects. Never crush, puncture, bend, or expose to water or heat.',
    preparationSteps:
      'Cover exposed metal terminals with non-conductive electrical/packing tape, place each battery or power bank in an individual plastic pouch or cardboard divider, and discharge partially if safe.',
    disposalRoute:
      'Use ONLY verified partners explicitly authorised for battery collection; never place batteries in household trash or mixed dry-waste bins.',
    specialPrecautions:
      'THERMAL/FIRE HAZARD: Swollen, leaking, overheated, or punctured lithium batteries must be isolated in a non-flammable container away from combustibles and clearly marked as damaged.',
    sortOrder: 9,
  },
  {
    name: 'Other Household Electronics',
    slug: 'other-household-electronics',
    description: 'Routers, modems, set-top boxes, small speakers, calculators, and miscellaneous domestic electronics.',
    isBatteryCategory: false,
    handlingInstructions:
      'Keep dry and intact; avoid mixing with wet waste or organic garbage.',
    preparationSteps:
      'Unplug power adapters, remove removable batteries (use battery pathway), and clear any stored Wi-Fi/router credentials via reset.',
    disposalRoute:
      'Route via a verified e-waste collection partner supporting general household electronics.',
    specialPrecautions:
      'Verify whether the partner accepts the specific appliance size/type before confirming drop-off or pickup.',
    sortOrder: 10,
  },
];

// Deterministic UUIDs for idempotent demo records (all flagged isDemo = true)
const DEMO_PARTNERS = [
  {
    userId: '11111111-1111-4111-8111-111111111101',
    partnerId: '22222222-2222-4222-8222-222222222101',
    email: 'demo.recycler.north@ecycle.example',
    fullName: 'North Bengaluru Demo Recycler Coordinator',
    organizationName: 'GreenCircuit North Collection Hub (Demo)',
    registrationNumber: 'DEMO-REF-BLR-001',
    phone: '+918000000101',
    address: 'Plot 14, Yelahanka New Town Industrial Area',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560064',
    latitude: 13.1007,
    longitude: 77.5963,
    serviceAreas: ['Yelahanka', 'Sahakara Nagar', 'Hebbal', 'Jakkur'],
    supportsPickup: true,
    supportsDropoff: true,
    operatingHours: 'Mon-Sat, 9:30 AM - 6:00 PM',
    verificationStatus: VerificationStatus.VERIFIED,
    verificationRemarks: 'Seeded demo partner record for academic demonstration only.',
    categorySlugs: [
      'laptops',
      'desktop-computers',
      'mobile-phones',
      'tablets',
      'monitors-displays',
      'printers-scanners',
      'keyboards-accessories',
      'chargers-cables',
      'batteries-power-banks',
      'other-household-electronics',
    ],
  },
  {
    userId: '11111111-1111-4111-8111-111111111102',
    partnerId: '22222222-2222-4222-8222-222222222102',
    email: 'demo.recycler.central@ecycle.example',
    fullName: 'Central Bengaluru Demo Drop-off Coordinator',
    organizationName: 'EcoDrop Electronics Recovery (Demo)',
    registrationNumber: 'DEMO-REF-BLR-002',
    phone: '+918000000102',
    address: '28 MG Road Service Lane, Shivajinagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560001',
    latitude: 12.9756,
    longitude: 77.6066,
    serviceAreas: ['Shivajinagar', 'Indiranagar', 'Malleshwaram'],
    supportsPickup: false,
    supportsDropoff: true,
    operatingHours: 'Tue-Sun, 10:00 AM - 5:30 PM',
    verificationStatus: VerificationStatus.VERIFIED,
    verificationRemarks: 'Seeded demo drop-off-only partner record for academic demonstration.',
    categorySlugs: [
      'mobile-phones',
      'tablets',
      'laptops',
      'keyboards-accessories',
      'chargers-cables',
      'other-household-electronics',
    ],
  },
  {
    userId: '11111111-1111-4111-8111-111111111103',
    partnerId: '22222222-2222-4222-8222-222222222103',
    email: 'demo.recycler.pending@ecycle.example',
    fullName: 'Pending Verification Demo Partner',
    organizationName: 'Kaveri E-Scrap Processors (Demo Pending)',
    registrationNumber: 'DEMO-REF-BLR-003',
    phone: '+918000000103',
    address: 'Peenya 2nd Stage, Phase IV',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560058',
    latitude: 13.0285,
    longitude: 77.5197,
    serviceAreas: ['Peenya', 'Yeshwanthpur'],
    supportsPickup: true,
    supportsDropoff: true,
    operatingHours: 'Mon-Fri, 9:00 AM - 5:00 PM',
    verificationStatus: VerificationStatus.PENDING,
    verificationRemarks: 'Awaiting administrator verification review.',
    categorySlugs: ['desktop-computers', 'monitors-displays', 'printers-scanners'],
  },
];

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not configured. Please create backend/.env before seeding.');
  }

  console.info('Seeding E-Cycle e-waste categories...');
  const categoryMap = new Map<string, string>();

  for (const cat of CATEGORIES) {
    const saved = await prisma.ewasteCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        isBatteryCategory: cat.isBatteryCategory,
        handlingInstructions: cat.handlingInstructions,
        preparationSteps: cat.preparationSteps,
        disposalRoute: cat.disposalRoute,
        specialPrecautions: cat.specialPrecautions,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: cat,
    });
    categoryMap.set(saved.slug, saved.id);
  }

  console.info(`Seeded ${categoryMap.size} e-waste categories.`);

  console.info('Seeding clearly marked demo recycler partners (isDemo = true)...');
  for (const p of DEMO_PARTNERS) {
    await prisma.user.upsert({
      where: { id: p.userId },
      update: {
        email: p.email,
        role: UserRole.RECYCLER,
        isActive: true,
        isDemo: true,
      },
      create: {
        id: p.userId,
        email: p.email,
        role: UserRole.RECYCLER,
        isActive: true,
        isDemo: true,
      },
    });

    await prisma.profile.upsert({
      where: { userId: p.userId },
      update: {
        fullName: p.fullName,
        phone: p.phone,
        city: p.city,
        state: p.state,
        postalCode: p.postalCode,
      },
      create: {
        userId: p.userId,
        fullName: p.fullName,
        phone: p.phone,
        city: p.city,
        state: p.state,
        postalCode: p.postalCode,
      },
    });

    await prisma.partner.upsert({
      where: { id: p.partnerId },
      update: {
        organizationName: p.organizationName,
        registrationNumber: p.registrationNumber,
        email: p.email,
        phone: p.phone,
        address: p.address,
        city: p.city,
        state: p.state,
        postalCode: p.postalCode,
        latitude: p.latitude,
        longitude: p.longitude,
        serviceAreas: p.serviceAreas,
        supportsPickup: p.supportsPickup,
        supportsDropoff: p.supportsDropoff,
        operatingHours: p.operatingHours,
        verificationStatus: p.verificationStatus,
        verificationRemarks: p.verificationRemarks,
        verifiedAt: p.verificationStatus === VerificationStatus.VERIFIED ? new Date() : null,
        isDemo: true,
        isActive: true,
      },
      create: {
        id: p.partnerId,
        userId: p.userId,
        organizationName: p.organizationName,
        registrationNumber: p.registrationNumber,
        email: p.email,
        phone: p.phone,
        address: p.address,
        city: p.city,
        state: p.state,
        postalCode: p.postalCode,
        latitude: p.latitude,
        longitude: p.longitude,
        serviceAreas: p.serviceAreas,
        supportsPickup: p.supportsPickup,
        supportsDropoff: p.supportsDropoff,
        operatingHours: p.operatingHours,
        verificationStatus: p.verificationStatus,
        verificationRemarks: p.verificationRemarks,
        verifiedAt: p.verificationStatus === VerificationStatus.VERIFIED ? new Date() : null,
        isDemo: true,
        isActive: true,
      },
    });

    for (const slug of p.categorySlugs) {
      const categoryId = categoryMap.get(slug);
      if (!categoryId) continue;
      await prisma.partnerCategory.upsert({
        where: {
          partnerId_categoryId: {
            partnerId: p.partnerId,
            categoryId,
          },
        },
        update: {},
        create: {
          partnerId: p.partnerId,
          categoryId,
        },
      });
    }
  }

  console.info(`Seeded ${DEMO_PARTNERS.length} demo partners.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
