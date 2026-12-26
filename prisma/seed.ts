import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const adminUsername = process.env.SEED_ADMIN_USERNAME || 'admin';
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@pmms.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe@123';

  // 1. Three fixed roles
  const roleNames = ['Super Admin', 'HR Manager', 'Project Incharge'] as const;
  const rolesByName: Record<string, number> = {};

  for (const name of roleNames) {
    const existing = await prisma.roleMaster.findFirst({
      where: { role_name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      rolesByName[name] = existing.role_id;
    } else {
      const created = await prisma.roleMaster.create({
        data: { role_name: name, is_active: true },
      });
      rolesByName[name] = created.role_id;
    }
  }

  // 2. Sample departments
  const departmentNames = ['Engineering', 'Human Resources', 'Operations'];
  const deptsByName: Record<string, number> = {};

  for (const name of departmentNames) {
    const existing = await prisma.departmentMaster.findFirst({
      where: { department_name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      deptsByName[name] = existing.department_id;
    } else {
      const created = await prisma.departmentMaster.create({
        data: { department_name: name, is_active: true },
      });
      deptsByName[name] = created.department_id;
    }
  }

  // 3. Sample units
  const unitDefs = [
    { name: 'Software Systems', dept: 'Engineering' },
    { name: 'Field Engineering', dept: 'Engineering' },
    { name: 'Talent & People Ops', dept: 'Human Resources' },
    { name: 'Field Operations', dept: 'Operations' },
  ];
  const unitsByName: Record<string, number> = {};

  for (const u of unitDefs) {
    const departmentId = deptsByName[u.dept];
    const existing = await prisma.unitMaster.findFirst({
      where: {
        department_id: departmentId,
        unit_name: { equals: u.name, mode: 'insensitive' },
      },
    });
    if (existing) {
      unitsByName[u.name] = existing.unit_id;
    } else {
      const created = await prisma.unitMaster.create({
        data: { unit_name: u.name, department_id: departmentId, is_active: true },
      });
      unitsByName[u.name] = created.unit_id;
    }
  }

  // 4. Clean standardized designations (core system roles + SRHU workbook)
  const designationNames = [
    'System Administrator',
    'HR Manager',
    'Project Incharge',
    'Advisor',
    'Alumni Relationship Coordinator',
    'Assistant Program Manager',
    'Associate AI Engineer',
    'Associate Application Developer',
    'Clinical Research Coordinator',
    'Consultant',
    'Coordinator',
    'Counsellor',
    'Data Entry Operator',
    'Digital Marketing Engineer',
    'DRTB Counsellor',
    'Executive',
    'Field Investigator',
    'Field Worker',
    'Field Worker / Scientific Administrative Assistant',
    'Jr. Assistant Researcher',
    'Jr. Research Fellow',
    'Jr. Technician',
    'Junior Engineer (Civil) Apprentice',
    'Lab Assistant',
    'Lab Technician',
    'Lab Technician - SRL',
    'Medical Social Worker',
    'Medical Social Worker - JRF',
    'Multi Tasking Staff (Office Support)',
    'Office Assistant',
    'Pharmacist',
    'Program Assistant (PA) - I',
    'Program Manager',
    'Program Professional (PP) - I',
    'Project Assistant',
    'Project Assistant (Technical)',
    'Project Assistant Statistics',
    'Project Associate - I',
    'Project Coordinator',
    'Project Research Scientist (Non-Medical)',
    'Project Research Scientist - B',
    'Project Research Scientist - II (Non-Medical)',
    'Project Scientist - I',
    'Project Scientist - I (Medical)',
    'Project Staff Nurse',
    'Project Staff Nurse III (Clinical)',
    'Project Technical - III (Non-Clinical)',
    'Project Technical Support',
    'Project Technical Support (Office Support)',
    'Project Technical Support - I',
    'Project Technical Support - III',
    'Project Technical Support - III (Central Care Coordinator)',
    'Research Assistant',
    'Research Associate and Stroke Counsellor',
    'Statistical Assistant',
    'Study Coordinator',
    'Supervisor',
    'Tailor',
    'TBHV',
    'Teacher',
    'Technical Officer - SRL',
    'Telecaller',
    'Trainee',
    'Trainee - CSE Lab',
    'Trainer',
    'Trainer, Electrician cum Plumber',
    'Visiting Faculty',
    'Volunteer',
  ];
  const designationsByName: Record<string, number> = {};

  for (const name of designationNames) {
    const existing = await prisma.designationMaster.findFirst({
      where: { designation_name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      designationsByName[name] = existing.designation_id;
    } else {
      const created = await prisma.designationMaster.create({
        data: { designation_name: name, is_active: true },
      });
      designationsByName[name] = created.designation_id;
    }
  }

  // 5. Sample skills
  const skillNames = [
    'TypeScript',
    'PostgreSQL',
    'React',
    'Project Management',
    'Field Survey',
    'GIS Mapping',
  ];

  for (const name of skillNames) {
    const existing = await prisma.skillMaster.findFirst({
      where: { skill_name: { equals: name, mode: 'insensitive' } },
    });
    if (!existing) {
      await prisma.skillMaster.create({
        data: { skill_name: name, is_active: true },
      });
    }
  }

  // 6. Standard education qualifications
  const educationNames = [
    '10th',
    '12th / Higher Secondary',
    'ITI / Vocational',
    'Diploma',
    'B.A.',
    'B.Sc.',
    'B.Com.',
    'BBA',
    'B.Tech / B.E.',
    'MBBS',
    'B.Sc. Nursing',
    'GNM / ANM',
    'M.A.',
    'M.Sc.',
    'M.Com.',
    'MBA',
    'M.Tech',
    'MD / MS',
    'Ph.D.',
    'Post-Doctoral',
    'Other',
  ];

  for (const name of educationNames) {
    const existing = await prisma.educationMaster.findFirst({
      where: { education_name: { equals: name, mode: 'insensitive' } },
    });
    if (!existing) {
      await prisma.educationMaster.create({
        data: { education_name: name, is_active: true },
      });
    }
  }

  // 7. Standard gender options
  const genderNames = ['Male', 'Female', 'Other', 'Prefer not to say'];

  for (const name of genderNames) {
    const existing = await prisma.genderMaster.findFirst({
      where: { gender_name: { equals: name, mode: 'insensitive' } },
    });
    if (!existing) {
      await prisma.genderMaster.create({
        data: { gender_name: name, is_active: true },
      });
    }
  }

  // 5b. Standardized education qualifications
  const educationNames = [
    '10th',
    '12th / Higher Secondary',
    'ITI / Vocational',
    'Diploma',
    'B.A.',
    'B.Sc.',
    'B.Com.',
    'BBA',
    'B.Tech / B.E.',
    'MBBS',
    'B.Sc. Nursing',
    'GNM / ANM',
    'M.A.',
    'M.Sc.',
    'M.Com.',
    'MBA',
    'M.Tech',
    'MD / MS',
    'Ph.D.',
    'Post-Doctoral',
    'Other',
  ];
  const educationsByName: Record<string, number> = {};

  for (const name of educationNames) {
    const existing = await prisma.educationMaster.findFirst({
      where: { education_name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      educationsByName[name] = existing.education_id;
    } else {
      const created = await prisma.educationMaster.create({
        data: { education_name: name, is_active: true },
      });
      educationsByName[name] = created.education_id;
    }
  }

  // 6. Super Admin employee (1-to-1 link target for user_manager)
  let adminEmployee = await prisma.employeeMaster.findFirst({
    where: {
      OR: [
        { employee_code: { equals: 'EMP-001', mode: 'insensitive' } },
        { employee_email: { equals: adminEmail, mode: 'insensitive' } },
      ],
    },
  });

  if (!adminEmployee) {
    adminEmployee = await prisma.employeeMaster.create({
      data: {
        employee_code: 'EMP-001',
        employee_name: 'Vikramaditya Sen',
        employee_email: adminEmail,
        employee_higher_education: 'M.Tech (Computer Science)',
        education_id: educationsByName['M.Tech'],
        education_specialization: 'Computer Science',
        employee_telephone: '+919800000001',
        employee_dob: new Date('1988-04-12'),
        job_posting_location: 'SRHU',
        designation_id: designationsByName['System Administrator'],
        unit_id: unitsByName['Software Systems'],
        employee_joining_date: new Date('2024-01-10'),
        employee_activity_status: 'ACTIVE',
        is_active: true,
      },
    });
  }

  // 7. Super Admin user account
  const existingUser = await prisma.userManager.findFirst({
    where: {
      OR: [
        { username: { equals: adminUsername, mode: 'insensitive' } },
        { employee_id: adminEmployee.employee_id },
      ],
    },
  });

  if (!existingUser) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const createdUser = await prisma.userManager.create({
      data: {
        role_id: rolesByName['Super Admin'],
        employee_id: adminEmployee.employee_id,
        username: adminUsername,
        password_hash: passwordHash,
        is_active: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        table_name: 'user_manager',
        record_id: createdUser.user_id,
        action_type: 'INSERT',
        new_values: {
          user_id: createdUser.user_id,
          username: createdUser.username,
          role_id: createdUser.role_id,
          employee_id: createdUser.employee_id,
          is_active: createdUser.is_active,
        },
        changed_by: createdUser.user_id,
      },
    });
  }

  console.log('Seed completed successfully.');
  console.log(`Super Admin username: ${adminUsername}`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
