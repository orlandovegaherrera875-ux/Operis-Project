import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function main() {
  console.log("Seeding Operis PostgreSQL database...");

  const seedPassword = process.env.SEED_PASSWORD || "OperisDemo2026!";
  const passwordHash = await bcrypt.hash(seedPassword, BCRYPT_ROUNDS);

  // 1. Seed Providers (Personal Profile + Companies/Specialists)
  const providers = [
    {
      id: "prov-self",
      email: "orlando@operis.dev",
      passwordHash,
      name: "Orlando Vega",
      avatar: "OV",
      role: "Full-Stack Developer & Physics Researcher",
      type: "Independent Provider",
      headquarters: "Your local area · Online worldwide",
      bio: "Full-Stack Developer & Physics Researcher. Available for local and remote software engineering projects.",
    },
    {
      id: "prov-1",
      email: "contact@aethelgard.example.com",
      passwordHash,
      name: "Aethelgard Property Group",
      avatar: "AP",
      role: "Property Management Firm",
      type: "Company",
      headquarters: "Local Metro (4.2 km away)",
      bio: "Full-service residential & commercial property management, tenant screening, and on-site maintenance.",
    },
    {
      id: "prov-2",
      email: "lukas@quantumlab.example.com",
      passwordHash,
      name: "Dr. Lukas Weber — Quantum & Math Lab",
      avatar: "LW",
      role: "Theoretical Physics & LaTeX Specialist",
      type: "Specialist",
      headquarters: "Zurich, Switzerland (Global Remote)",
      bio: "1-on-1 online instruction in Differential Geometry, General Relativity, and LaTeX technical typesetting.",
    },
    {
      id: "prov-3",
      email: "hello@kuroshio.example.com",
      passwordHash,
      name: "Kuroshio Cloud Systems",
      avatar: "KC",
      role: "Cloud & Database Engineering",
      type: "Company",
      headquarters: "Shibuya, Tokyo (Global Remote)",
      bio: "Distributed Node.js & Python API architecture, PostgreSQL optimization, and remote DevOps consulting.",
    },
    {
      id: "prov-4",
      email: "ops@vanguardgis.example.com",
      passwordHash,
      name: "Vanguard Local Surveying & Drone LiDAR",
      avatar: "VL",
      role: "GIS & Structural Surveying",
      type: "Company",
      headquarters: "Local District (11.0 km away)",
      bio: "High-precision GIS terrain mapping and local building inspections.",
    },
  ];

  for (const prov of providers) {
    await prisma.provider.upsert({
      where: { id: prov.id },
      update: prov,
      create: prov,
    });
  }

  // 2. Seed Follow Relationships
  const follows = [
    { followerId: "prov-self", followingId: "prov-1" },
    { followerId: "prov-self", followingId: "prov-3" },
  ];

  for (const follow of follows) {
    await prisma.follow.upsert({
      where: {
        followerId_followingId: {
          followerId: follow.followerId,
          followingId: follow.followingId,
        },
      },
      update: {},
      create: follow,
    });
  }

  // 3. Seed Services
  const services = [
    {
      id: "srv-101",
      providerId: "prov-1",
      title: "Full-Scope Residential & Commercial Property Management",
      scope: "LOCAL",
      category: "Property Management",
      locationLabel: "Within 15 km Radius",
      distanceKm: 4.2,
      rate: 180,
      unit: "month",
      description:
        "Complete local property oversight: 24/7 maintenance dispatch, monthly financial reconciliation, and legal lease compliance.",
    },
    {
      id: "srv-102",
      providerId: "prov-2",
      title: "Advanced Online Seminar: Differential Geometry & Gauge Theory",
      scope: "REMOTE",
      category: "Online Education",
      locationLabel: "Worldwide Live Sessions",
      distanceKm: null,
      rate: 55,
      unit: "hour",
      description:
        "Interactive live remote sessions covering manifolds, fiber bundles, and theoretical physics problem sets with annotated LaTeX notes.",
    },
    {
      id: "srv-103",
      providerId: "prov-3",
      title: "Production REST API & Database Architecture Audit",
      scope: "REMOTE",
      category: "Software Engineering",
      locationLabel: "Global Remote Delivery",
      distanceKm: null,
      rate: 95,
      unit: "hour",
      description:
        "Codebase review, indexing strategy for spatial/relational schemas, and automated CI/CD container setup for engineering teams.",
    },
    {
      id: "srv-104",
      providerId: "prov-4",
      title: "On-Site GIS Topographic & Structural Property Inspection",
      scope: "LOCAL",
      category: "Surveying & GIS",
      locationLabel: "Local Area (11 km)",
      distanceKm: 11.0,
      rate: 240,
      unit: "project",
      description:
        "On-location drone photogrammetry and structural elevation reporting for real estate owners and civil contractors.",
    },
  ];

  for (const srv of services) {
    await prisma.service.upsert({
      where: { id: srv.id },
      update: srv,
      create: srv,
    });
  }

  // 4. Seed Promotions
  const promotions = [
    {
      id: "promo-301",
      providerId: "prov-3",
      title: "25% Off First PostgreSQL & API Performance Audit",
      discountPercent: 25,
      code: "KUROSHIO25",
      scope: "REMOTE",
      locationLabel: "Global Remote",
      distanceKm: null,
      expiresAt: daysFromNow(30),
      description:
        "New startup and engineering teams receive 25% off a full query plan review, index optimization, and CI/CD audit.",
    },
    {
      id: "promo-302",
      providerId: "prov-1",
      title: "First Month Free Property Onboarding & Inspection",
      discountPercent: 100,
      code: "LOCALWELCOME",
      scope: "LOCAL",
      locationLabel: "Local Metro (4.2 km)",
      distanceKm: 4.2,
      expiresAt: daysFromNow(14),
      description:
        "Sign a residential or commercial management plan this month and get full initial inspection and onboarding waived.",
    },
  ];

  for (const promo of promotions) {
    await prisma.promotion.upsert({
      where: { id: promo.id },
      update: promo,
      create: promo,
    });
  }

  // 5. Seed Community Posts
  const posts = [
    {
      id: "post-201",
      providerId: "prov-2",
      content:
        "I just published a new set of visual notes on differential geometry for students beginning their first course. Happy to answer questions and share the materials.",
      category: "Learning resources",
      scope: "REMOTE",
      locationLabel: "Worldwide",
      distanceKm: null,
      likes: 18,
    },
    {
      id: "post-202",
      providerId: "prov-3",
      content:
        "Our engineering team is sharing practical lessons from a recent PostgreSQL performance project: start with query plans, then measure every index change.",
      category: "Engineering insight",
      scope: "REMOTE",
      locationLabel: "Worldwide",
      distanceKm: null,
      likes: 32,
    },
    {
      id: "post-203",
      providerId: "prov-1",
      content:
        "A quick neighborhood update: our maintenance crew has new openings this week for property walkthroughs and seasonal inspections.",
      category: "Community update",
      scope: "LOCAL",
      locationLabel: "Local Metro",
      distanceKm: 4.2,
      likes: 12,
    },
  ];

  for (const post of posts) {
    await prisma.post.upsert({
      where: { id: post.id },
      update: post,
      create: post,
    });
  }

  // 6. Seed Active Contract & Initial Chat Messages
  await prisma.contract.upsert({
    where: { id: "cnt-901" },
    update: {},
    create: {
      id: "cnt-901",
      serviceId: "srv-101",
      clientId: "prov-self",
      providerId: "prov-1",
      rateLabel: "$180/month",
      status: "IN_PROGRESS",
    },
  });

  const existingMsgs = await prisma.message.count();
  if (existingMsgs === 0) {
    await prisma.message.createMany({
      data: [
        {
          senderId: "prov-1",
          receiverId: "prov-self",
          text: "Hello Orlando! Let us know if you need the monthly inspection schedule for your property.",
        },
        {
          senderId: "prov-2",
          receiverId: "prov-self",
          text: "Welcome! We can focus our next online session on Riemannian curvature tensors.",
        },
        {
          senderId: "prov-3",
          receiverId: "prov-self",
          text: "Hi! Feel free to share your GitHub repository link whenever you're ready for an API review.",
        },
      ],
    });
  }

  console.log("Operis seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });