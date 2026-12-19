import dotenv from 'dotenv';
import path from 'path';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

interface StaffRow {
  srNo: number;
  code: string | null;
  name: string;
  designation: string;
  guardian: string | null;
  projectName: string;
  ownerUnit: string;
  projectOwner: string;
  joiningDate: string | null;
  contractEndDate: string | null;
  postingLocation: string | null;
  remarks: string | null;
  employmentType?: string;
}

const DEPARTMENTS: Record<string, string[]> = {
  'Medical & Hospital Services': [
    'HIMS',
    'Himalayan Hospital',
    'CRI',
    'CCRC',
    'Neurology',
    'Department of Microbiology',
  ],
  'Rural & Community Development': [
    'RDI',
    'Community Health Services',
    'Watsun',
  ],
  'Academic Schools & Yoga': [
    'SST',
    'SBS',
    'SYS',
    'SRHU',
  ],
  'Administration & HR': [
    'Administration',
    'Human Resources',
    'Alumni Cell',
  ],
};

function mapUnit(rawUnit: string, projectName: string): string {
  const u = rawUnit.trim();
  if (!u) {
    if (projectName.includes('Alumni')) return 'Alumni Cell';
    if (projectName.includes('Wipro') || projectName.includes('Anusandhan')) return 'RDI';
    return 'SRHU';
  }
  if (u === 'CRC') return 'CRI';
  if (u === 'Depatment of Microbiology') return 'Department of Microbiology';
  if (u === 'School of Science & Technology' || u === 'SST') return 'SST';
  if (u === 'School of Biosciences' || u === 'SBS') return 'SBS';
  if (u === 'Yoga Science' || u === 'SYS') return 'SYS';
  return u;
}

function normalizeOwner(rawOwner: string, projectName: string): { code: string; name: string; unit: string; designation: string } {
  const o = rawOwner.trim();
  if (!o) {
    return {
      code: 'PI-ALUMNI',
      name: 'Alumni Cell Coordinator',
      unit: 'Alumni Cell',
      designation: 'Project Manager',
    };
  }
  const lowered = o.toLowerCase();
  if (lowered.includes('juhi kalra')) return { code: 'PI-JUHI', name: 'Dr. Juhi Kalra', unit: 'HIMS', designation: 'Project Manager' };
  if (lowered.includes('yogesh saxena')) return { code: 'PI-YOGESH', name: 'Dr. Yogesh Saxena', unit: 'HIMS', designation: 'Project Manager' };
  if (lowered.includes('hemant kumar nautiyal')) return { code: 'PI-HEMANT', name: 'Dr. Hemant Kumar Nautiyal', unit: 'HIMS', designation: 'Project Manager' };
  if (lowered.includes('rajeev bijalwan')) return { code: 'PI-RAJEEV', name: 'Dr. Rajeev Bijalwan', unit: 'RDI', designation: 'Project Manager' };
  if (lowered.includes('nitesh kaushik')) return { code: 'PI-NITESH', name: 'Dr. Nitesh Kaushik', unit: 'Watsun', designation: 'Project Manager' };
  if (lowered.includes('usha sigh') || lowered.includes('usha singh')) return { code: 'PI-USHA', name: 'Mrs. Usha Singh', unit: 'RDI', designation: 'Project Manager' };
  if (lowered.includes('semwal') || lowered.includes('samwal')) return { code: 'PI-JAYANTI', name: 'Dr. Jayanti Semwal', unit: 'HIMS', designation: 'Project Manager' };
  if (lowered.includes('sunil sani') || lowered.includes('sunil saini')) return { code: 'PI-SUNIL', name: 'Dr. Sunil Saini', unit: 'CRI', designation: 'Project Manager' };
  if (lowered.includes('deepak goel')) return { code: 'PI-DEEPAK', name: 'Dr. Deepak Goel', unit: 'HIMS', designation: 'Project Manager' };
  if (lowered.includes('ashwani bhat')) return { code: 'PI-ASHWANI', name: 'Dr. Ashwani Bhat', unit: 'HIMS', designation: 'Project Manager' };
  if (lowered.includes('kanchan bisht')) return { code: 'PI-KANCHAN', name: 'Dr. Kanchan Bisht', unit: 'HIMS', designation: 'Project Manager' };
  if (lowered.includes('divya anthwal')) return { code: 'PI-DIVYA-A', name: 'Dr. Divya Anthwal', unit: 'SBS', designation: 'Project Manager' };
  if (lowered.includes('medical superintendent')) return { code: 'PI-MEDSUP', name: 'Medical Superintendent', unit: 'Himalayan Hospital', designation: 'Project Manager' };
  if (lowered.includes('saloni malik')) return { code: 'PI-SALONI-M', name: 'Dr. Saloni Malik', unit: 'SYS', designation: 'Project Manager' };
  if (lowered.includes('abhishek kand')) return { code: 'PI-ABHISHEK', name: 'Dr. Abhishek Kandwal', unit: 'CCRC', designation: 'Project Manager' };
  if (lowered.includes('neel mani')) return { code: 'PI-NEEL', name: 'Dr. Neel Mani', unit: 'SST', designation: 'Project Manager' };
  if (lowered.includes('mala tripathi')) return { code: 'PI-MALA', name: 'Dr. Mala Tripathi', unit: 'SYS', designation: 'Project Manager' };
  if (lowered.includes('pramod kumar')) return { code: 'PI-PRAMOD', name: 'Dr. Pramod Kumar', unit: 'SST', designation: 'Project Manager' };
  if (lowered.includes('garima mittal')) return { code: 'PI-GARIMA', name: 'Dr. Garima Mittal', unit: 'Department of Microbiology', designation: 'Project Manager' };
  if (lowered.includes('prashast bisht')) return { code: 'PI-PRASHAST', name: 'Mr. Prashast Bisht', unit: 'Community Health Services', designation: 'Project Manager' };
  if (lowered.includes('rps rawat')) return { code: 'PI-RPS', name: 'Mr. RPS Rawat', unit: 'SRHU', designation: 'Project Manager' };
  if (lowered.includes('vivek kumar')) return { code: 'PI-VIVEK', name: 'Dr. Vivek Kumar', unit: 'SBS', designation: 'Project Manager' };
  if (lowered.includes('piyush dhayani')) return { code: 'PI-PIYUSH', name: 'Mr. Piyush Dhayani', unit: 'SRHU', designation: 'Project Manager' };
  if (lowered.includes('principal - sst') || lowered.includes('director-sst')) return { code: 'PI-DIR-SST', name: 'Director - SST', unit: 'SST', designation: 'Project Manager' };
  if (lowered.includes('director-sbs')) return { code: 'PI-DIR-SBS', name: 'Director - SBS', unit: 'SBS', designation: 'Project Manager' };
  if (lowered.includes('principal office -hims')) return { code: 'PI-PRIN-HIMS', name: 'Principal Office - HIMS', unit: 'HIMS', designation: 'Project Manager' };
  return {
    code: `PI-${o.replace(/[^A-Z0-9]/gi, '').slice(0, 10).toUpperCase()}`,
    name: o,
    unit: mapUnit('', projectName),
    designation: 'Project Manager',
  };
}

function normalizeProjectKey(rawName: string): { name: string; codeHint: string } {
  const n = rawName.trim().replace(/\s+/g, ' ');
  if (n === 'Standard Treatment Workflows (STWs)') return { name: 'Standard Treatment Workflows (STWs)', codeHint: 'PRJ-STW' };
  if (n === 'Hygience Practices and Associated Risk Factors') return { name: 'Hygiene Practices and Associated Risk Factors', codeHint: 'PRJ-HYG' };
  if (n === 'Effects of Advanced Trauma Life Support') return { name: 'Effects of Advanced Trauma Life Support', codeHint: 'PRJ-ATLS' };
  if (n === 'NSIL Project') return { name: 'NSIL Project', codeHint: 'PRJ-NSIL' };
  if (n === 'Flying Birds') return { name: 'Flying Birds', codeHint: 'PRJ-FLY' };
  if (n === 'Waste Paper Recycle Unit') return { name: 'Waste Paper Recycle Unit', codeHint: 'PRJ-WPR' };
  if (n === 'Handloom Unit') return { name: 'Handloom Unit', codeHint: 'PRJ-HND' };
  if (n === 'SANKALP - ICMR') return { name: 'SANKALP - ICMR', codeHint: 'PRJ-SANKALP' };
  if (n === 'Vocational Training Program') return { name: 'Vocational Training Program', codeHint: 'PRJ-VTP' };
  if (n === 'NMHS') return { name: 'NMHS', codeHint: 'PRJ-NMHS' };
  if (n === 'Tailoring') return { name: 'Tailoring', codeHint: 'PRJ-TAILOR' };
  if (n === 'ICMR Task Force- CRISPI Project' || n === 'ICMR-Project-CRISPI' || n === 'CRISPI Project') {
    return { name: 'ICMR Task Force - CRISPI Project', codeHint: 'PRJ-CRISPI' };
  }
  if (n.includes('Hospital Basedcancer Registry') || n.includes('HBCR-DM')) {
    return { name: 'Hospital Based Cancer Registry in India (HBCR-DM)', codeHint: 'PRJ-HBCR' };
  }
  if (n === 'Wipro Project') return { name: 'Wipro Project', codeHint: 'PRJ-WIPRO' };
  if (n === 'Wipro Care Project') return { name: 'Wipro Care Project', codeHint: 'PRJ-WIPROC' };
  if (n === 'CSE Lab') return { name: 'CSE Lab', codeHint: 'PRJ-CSELAB' };
  if (n === 'SST') return { name: 'SST CSE Lab Training', codeHint: 'PRJ-SSTLAB' };
  if (n === 'Aakhar') return { name: 'Aakhar', codeHint: 'PRJ-AAKHAR' };
  if (n === 'DMT Project') return { name: 'DMT Project', codeHint: 'PRJ-DMT' };
  if (n === 'Hospital Based stroke Registry under ICMR') return { name: 'Hospital Based Stroke Registry under ICMR', codeHint: 'PRJ-STROKE' };
  if (n.includes('Epidemiological study of Dementia')) return { name: 'Epidemiological Study of Dementia in Uttarakhand', codeHint: 'PRJ-DEMENTIA' };
  if (n.includes('Microglia Lipid Droplets')) return { name: 'Investigating Microglia Lipid Droplets Involvement in Glioblastoma', codeHint: 'PRJ-GLIO' };
  if (n.includes('BPaL Resistance')) return { name: 'BPaL Resistance: Genotype-Phenotype Correlation in M. tuberculosis', codeHint: 'PRJ-BPAL' };
  if (n.includes('Tuberclusis Elimination Programme')) return { name: 'National Tuberculosis Elimination Programme (NTEP)', codeHint: 'PRJ-NTEP' };
  if (n.includes('National AIDS Control Program')) return { name: 'National AIDS Control Program (NACP)', codeHint: 'PRJ-NACP' };
  if (n.includes('Blood Transfusion Service')) return { name: 'Blood Transfusion Service (BTS)', codeHint: 'PRJ-BTS' };
  if (n === 'PTLD - PR') return { name: 'PTLD - PR', codeHint: 'PRJ-PTLD' };
  if (n.includes('Empoering Rural Women')) return { name: 'Empowering Rural Women Health, Well-Being, and Socio-Economic Upliftment', codeHint: 'PRJ-RWH' };
  if (n === 'Alumni Association') return { name: 'Alumni Association', codeHint: 'PRJ-ALUMNI' };
  if (n === 'CSR Project - SBI') return { name: 'CSR Project - SBI', codeHint: 'PRJ-SBI' };
  if (n.includes('Palliative Care in 10 Hospitals')) return { name: 'ICMR - Capacity Building for Palliative Care in 10 Hospitals in North India', codeHint: 'PRJ-PALL10' };
  if (n.includes('Billing Capacity')) return { name: 'Billing Capacity of Palliative Care Services - Chronic Debilitating Conditions', codeHint: 'PRJ-PALLBC' };
  if (n.includes('HistoAI')) return { name: 'HistoAI: Contextual Historical Data Repository with LLM-Powered Search', codeHint: 'PRJ-HISTOAI' };
  if (n.includes('AURA')) return { name: 'AURA: AI-Enabled Unified Reporting for Accounting', codeHint: 'PRJ-AURA' };
  if (n.includes('Anusandhan National Research')) {
    return { name: 'Anusandhan National Research Foundation', codeHint: 'PRJ-ANRF' };
  }
  if (n === 'ANRF/ARG Project') {
    return { name: 'ANRF/ARG Project', codeHint: 'PRJ-ANRF-ARG' };
  }
  if (n.includes('Brahamgiri Prananyam')) return { name: 'Effectiveness of Bhramari Pranayama in Enhancing Wound Healing', codeHint: 'PRJ-YOGAWH' };
  if (n.startsWith('DHR Starpup Grant')) return { name: 'DHR Startup Grant', codeHint: 'PRJ-DHR' };
  if (n === 'ICMR Project') return { name: 'ICMR Project (Microbiology)', codeHint: 'PRJ-ICMRMB' };
  if (n === 'Community Health Services') return { name: 'Community Health Services', codeHint: 'PRJ-CHS' };
  if (n === 'Ayurvedic Centre') return { name: 'Ayurvedic Centre', codeHint: 'PRJ-AYUR' };
  if (n === 'IDMD-Engineering') return { name: 'IDMD-Engineering', codeHint: 'PRJ-IDMD' };
  if (n.includes('Internship Programme')) return { name: 'Internship Programme - Earn While You Learn (SRHUJAR)', codeHint: 'PRJ-SRHUJAR' };
  if (n === 'Consultancy-') return { name: 'Consultancy', codeHint: 'PRJ-CONSULT' };
  if (n === 'Digital Upshot Pvt Ltd, New Delhi') return { name: 'Digital Upshot Pvt Ltd, New Delhi', codeHint: 'PRJ-DIGUP' };
  if (n === 'AdaptiLMS, Punjab') return { name: 'AdaptiLMS, Punjab', codeHint: 'PRJ-ADAPTI' };
  if (n === 'AiMarket, Mumbai') return { name: 'AiMarket, Mumbai', codeHint: 'PRJ-AIMKT' };
  if (n === 'SRHU, Dehradun') return { name: 'SRHU, Dehradun', codeHint: 'PRJ-SRHUDDN' };
  return { name: n, codeHint: `PRJ-${n.replace(/[^A-Z0-9]/gi, '').slice(0, 10).toUpperCase()}` };
}

function parseExcelDate(raw: string | null): Date | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s || s === '-') return null;

  // Handle typo like 31.07-2027
  const dotDash = s.match(/^(\d{1,2})[.-](\d{1,2})[.-](\d{4})$/);
  if (dotDash) {
    const [, d, m, y] = dotDash;
    return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  }

  // DD/MM/YYYY explicitly in Visiting Faculty (e.g. 30/11/2026)
  const slashParts = s.split('/');
  if (slashParts.length === 3) {
    const a = Number(slashParts[0]);
    const b = Number(slashParts[1]);
    const y = Number(slashParts[2]);
    // If first part > 12, it's DD/MM/YYYY; otherwise workbook format is M/D/YYYY
    if (a > 12) {
      return new Date(Date.UTC(y, b - 1, a));
    }
    return new Date(Date.UTC(y, a - 1, b));
  }

  return null;
}

function normalizeName(raw: string): { display: string; canonicalKey: string } {
  const cleaned = raw.replace(/\u00a0/g, ' ').trim().replace(/\s+/g, ' ');
  const noPrefix = cleaned.replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.)\s*/i, '').trim();
  // Merge known spelling typos across rows
  let canonical = noPrefix.toLowerCase();
  if (canonical === 'pragyanand saho') canonical = 'pragyananda sahoo';
  if (canonical === 'vishnu tripati') canonical = 'vishnu tripathi';
  return { display: cleaned, canonicalKey: canonical };
}

function normalizeDesignation(raw: string): string {
  const d = raw.replace(/\s+/g, ' ').trim();
  if (!d || d === '-') return 'Project Staff';
  if (d === 'Telly caller') return 'Telecaller';
  if (d === 'Assocate AI Engineer') return 'Associate AI Engineer';
  if (d === 'Assocate Application Developer') return 'Associate Application Developer';
  return d;
}

function inferEmploymentType(designation: string, remarks: string | null, sheetType?: string): string {
  if (sheetType) return sheetType;
  const r = (remarks || '').toLowerCase();
  const d = designation.toLowerCase();
  if (r.includes('per piece')) return 'PER_PIECE';
  if (d.includes('visiting faculty')) return 'VISITING_FACULTY';
  if (d === 'advisor') return 'ADVISOR';
  if (d.includes('volunteer')) return 'VOLUNTEER';
  if (d.includes('apprentice')) return 'APPRENTICE';
  if (d.includes('trainee')) return 'TRAINEE';
  return 'PROJECT_STAFF';
}

const RAW_PROJECT_STAFF: StaffRow[] = [
  { srNo: 1, code: null, name: 'Ms. Pooja Latwal', designation: 'Project Research Scientist- B', guardian: 'Mr. Gopal Singh', projectName: 'Standard Treatment Workflows (STWs)', ownerUnit: 'HIMS', projectOwner: 'Dr. Juhi Kalra', joiningDate: '10/15/2025', contractEndDate: '10/14/2026', postingLocation: 'Department of Medical Education, HIMS', remarks: null },
  { srNo: 2, code: null, name: 'Ms. Shweta Rauthan', designation: 'Data Entry Operator', guardian: 'Mr. Devendra Singh', projectName: 'Standard Treatment Workflows (STWs)', ownerUnit: 'HIMS', projectOwner: 'Dr. Juhi Kalra', joiningDate: '10/15/2025', contractEndDate: '10/14/2026', postingLocation: 'Department of Medical Education, HIMS', remarks: null },
  { srNo: 3, code: null, name: 'Ms. Rashmi', designation: 'Project Technical Support-III', guardian: 'Mr. J.L Thapa', projectName: 'Standard Treatment Workflows (STWs)', ownerUnit: 'HIMS', projectOwner: 'Dr. Juhi Kalra', joiningDate: '10/15/2025', contractEndDate: '10/14/2026', postingLocation: 'Department of Medical Education, HIMS', remarks: null },
  { srNo: 4, code: null, name: 'Diya Pokhriyal', designation: 'Field worker', guardian: 'Mr. Dinesh Pokhriyal', projectName: 'Hygience Practices and Associated Risk Factors', ownerUnit: 'HIMS', projectOwner: 'Dr. Yogesh Saxena', joiningDate: '7/29/2025', contractEndDate: '1/28/2026', postingLocation: 'Physiology Department', remarks: null },
  { srNo: 5, code: null, name: 'Harsh Baluni', designation: 'Field worker', guardian: 'Mr. Chakrdhar Baluni', projectName: 'Hygience Practices and Associated Risk Factors', ownerUnit: 'HIMS', projectOwner: 'Dr. Yogesh Saxena', joiningDate: '9/1/2025', contractEndDate: '2/28/2026', postingLocation: 'Physiology Department', remarks: null },
  { srNo: 6, code: null, name: 'Anju paliyal', designation: 'Clinical research coordinator', guardian: 'Mr. Makan singh', projectName: 'Effects of Advanced Trauma Life Support', ownerUnit: 'HIMS', projectOwner: 'Dr Hemant Kumar Nautiyal', joiningDate: '11/7/2024', contractEndDate: '3/1/2026', postingLocation: 'Surgery Department', remarks: 'Surgery Department' },
  { srNo: 7, code: null, name: 'Mr. Vikash kumar', designation: 'Pharmacist', guardian: null, projectName: 'NSIL Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '4/1/2025', contractEndDate: '3/31/2026', postingLocation: 'Nagtha, Kalsi', remarks: null },
  { srNo: 8, code: null, name: 'Ms. Saloni', designation: 'Teacher', guardian: 'Mr. Satya Prakash', projectName: 'Flying Birds', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '7/26/2024', contractEndDate: null, postingLocation: 'RDI', remarks: null },
  { srNo: 9, code: null, name: 'Mr. Kushagra', designation: 'Trainer', guardian: null, projectName: 'Waste Paper Recycle Unit', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '2/12/2024', contractEndDate: '2/13/2026', postingLocation: 'Waste Paper Recycle Unit', remarks: null },
  { srNo: 10, code: null, name: 'Mr. Kishan Singh', designation: 'Trainer', guardian: 'Mr. Dharam Singh', projectName: 'Handloom Unit', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '6/3/2025', contractEndDate: '6/2/2026', postingLocation: 'Handloom Unit', remarks: null },
  { srNo: 11, code: null, name: 'Ms. Vandana Kukreti', designation: 'Jr. Technician', guardian: 'Mr. Subnesh Kukreti', projectName: 'Waste Paper Recycle Unit', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '12/4/2025', contractEndDate: '12/3/2026', postingLocation: 'Waste Paper Recycle Unit', remarks: null },
  { srNo: 12, code: null, name: 'Dr. Divya Verma', designation: 'Project Research Scientific-II (Non-Medical)', guardian: 'Dr. Abhay Singh', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '11/4/2024', contractEndDate: '11/3/2025', postingLocation: 'RDI', remarks: 'Mail sent for update' },
  { srNo: 13, code: null, name: 'Dr. Aakriti Jasrotia', designation: 'Study Coordinator', guardian: 'Mr. Rakesh Jasrotia', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '11/11/2024', contractEndDate: '11/10/2025', postingLocation: 'RDI', remarks: 'Mail sent for update' },
  { srNo: 14, code: null, name: 'Mr. Ayush Bhatt', designation: 'Project Technical Support', guardian: 'Mr. Dinesh Prasad Bhatt', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/1/2025', contractEndDate: '4/30/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 15, code: null, name: 'Mr. Manjeet Kumar', designation: 'Project Technical Support', guardian: 'Mr. Jitendra Kumar', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/1/2025', contractEndDate: '4/30/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 16, code: null, name: 'Ms. Payal Bhatt', designation: 'Project Technical Support', guardian: 'Mr. Sanjay Bhatt', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/1/2025', contractEndDate: '4/30/2026', postingLocation: 'RDI', remarks: 'Serving Notice Period (LWD 31-12-2025)' },
  { srNo: 17, code: null, name: 'Ms. Nagma Mirza', designation: 'Project Technical Support', guardian: 'Mr. Riyasat Ali', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/1/2025', contractEndDate: '4/30/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 18, code: null, name: 'Dr. Simran Sanoria', designation: 'Project Technical Support', guardian: 'Mr. Birender Singh', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '9/23/2024', contractEndDate: '9/22/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 19, code: null, name: 'Ms. Aayushi Thapa', designation: 'Project Technical Support (Office Support)', guardian: 'Mr. Kamal Thapa', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '10/18/2025', contractEndDate: '10/17/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 20, code: null, name: 'Mr. Ankit Negi', designation: 'Project Technical Support (Office Support)', guardian: 'Mr. Dinesh Singh Negi', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '10/18/2025', contractEndDate: '10/17/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 21, code: null, name: 'Dr. Harsimran Kaur', designation: 'Project Technical- III Non clinical', guardian: 'Mr. Charanjeet Singh', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '3/3/2025', contractEndDate: '3/2/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 22, code: null, name: 'Ms. Tannu', designation: 'Project Technical Support- III', guardian: 'Mr. Ashok Kumar', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '3/3/2025', contractEndDate: '3/2/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 23, code: null, name: 'Ms. Diya Rawat', designation: 'Telly caller', guardian: 'Mr. Bashan Singh Rawat', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '3/3/2025', contractEndDate: '3/2/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 24, code: null, name: 'Mr. Aaditya Kohli', designation: 'Project Technical Support- III Central care Coordinator', guardian: 'Late Mohinder Kohli', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '3/3/2025', contractEndDate: '3/2/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 25, code: null, name: 'Mr. Suraj', designation: 'Project Technical Support- III', guardian: 'Mr. Jagat Singh', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '3/10/2025', contractEndDate: '3/9/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 26, code: null, name: 'Ms. Amrita Kuriyal', designation: 'Trainer', guardian: null, projectName: 'Vocational Training Program', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '1/1/2026', contractEndDate: '3/31/2026', postingLocation: 'Skill Centre', remarks: null },
  { srNo: 27, code: null, name: 'Mr. Akhilesh Goswami', designation: 'Trainer, Electrician cum Plumber', guardian: 'Late. Brij Kishor Goswami', projectName: 'Vocational Training Program', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '1/1/2026', contractEndDate: '3/31/2026', postingLocation: 'Skill Centre', remarks: null },
  { srNo: 28, code: null, name: 'Mr. Omprakash Raturi', designation: 'Trainer, Electrician cum Plumber', guardian: 'Late. Ramesh Chandra Raturi', projectName: 'Vocational Training Program', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '1/1/2026', contractEndDate: '3/31/2026', postingLocation: 'Skill Centre', remarks: null },
  { srNo: 29, code: null, name: 'Ms. Nidhi Manwal', designation: 'Project Staff Nurse', guardian: 'Mr. Arun Manwal', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/5/2025', contractEndDate: '5/4/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 30, code: null, name: 'Mr. Gaurav Kumar', designation: 'Project Technical Support', guardian: 'Mr. Pooran Chand', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/3/2025', contractEndDate: '5/2/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 31, code: null, name: 'Ms. Priyanka Saini', designation: 'Project Staff Nurse', guardian: 'Mr. Saurav Ravi', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/3/2025', contractEndDate: '5/2/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 32, code: null, name: 'Mr. Gourav Chand Ramola', designation: 'Project Technical Support', guardian: 'Mr. Kushal Chand Ramola', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/3/2025', contractEndDate: '5/2/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 33, code: null, name: 'Ms. Vanshika Mittal', designation: 'Project Staff Nurse', guardian: 'Mr. Sanjay Mittal', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/3/2025', contractEndDate: '5/2/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 34, code: null, name: 'Ms. Pinky Saini', designation: 'Project Staff Nurse', guardian: 'Mr. Omprakash Saini', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '5/5/2025', contractEndDate: '5/4/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 35, code: null, name: 'Ms. Shruti Katiyar', designation: 'Project Coordinator', guardian: 'Mr. Narendra Pal Singh Katiyar', projectName: 'NSIL Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '6/9/2025', contractEndDate: '3/31/2026', postingLocation: 'KALSI', remarks: null },
  { srNo: 36, code: null, name: 'Ms. Shama Parveen', designation: 'Project Staff Nurse', guardian: 'Mohd. Shamshad', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '7/25/2025', contractEndDate: '7/24/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 37, code: null, name: 'Ms. Tabssum Khatun', designation: 'Project Staff Nurse', guardian: 'Mohd. Amjad Ali', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '7/25/2025', contractEndDate: '7/24/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 38, code: null, name: 'Ms. Sakshi Kala', designation: 'Project Staff Nurse', guardian: 'Mr. Ramesh Chandra Kala', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '7/25/2025', contractEndDate: '7/24/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 39, code: null, name: 'Mr. Akshit Kumar Ghildiyal', designation: 'Multi Tasking Staff (Office Support)', guardian: 'Late. Mr. Umesh Chandra Ghildiyal', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '7/25/2025', contractEndDate: '7/24/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 40, code: null, name: 'Mr. Pradeep Kumar Arya', designation: 'Project Assistant', guardian: 'Mr. Pawan Dass', projectName: 'NMHS', ownerUnit: 'Watsun', projectOwner: 'Mr. Nitesh Kaushik', joiningDate: '9/1/2025', contractEndDate: '8/31/2026', postingLocation: 'Watsan Department', remarks: null },
  { srNo: 41, code: null, name: 'Ms. Shivani Rawat', designation: 'Office Assistant', guardian: 'Mr. Ravindra Singh Rawat', projectName: 'NMHS', ownerUnit: 'Watsun', projectOwner: 'Mr. Nitesh Kaushik', joiningDate: '9/4/2025', contractEndDate: '9/3/2026', postingLocation: 'Watsan Department', remarks: null },
  { srNo: 42, code: null, name: 'Ms. Usha Gaur', designation: 'Tailor', guardian: 'Subodh Gour', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '6/1/2011', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 43, code: null, name: 'Mr. Balwant', designation: 'Tailor', guardian: 'Jaysi Singh', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '9/1/2022', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 44, code: null, name: 'Mr. Jasvindra Singh', designation: 'Tailor', guardian: 'Amarjeet singh', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '10/1/2024', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 45, code: null, name: 'Mr. Suresh Prasad', designation: 'Tailor', guardian: 'Kishori Lal', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '9/6/2016', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 46, code: null, name: 'Mr. Rahul', designation: 'Tailor', guardian: 'Sukhveer Singh', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '2/17/2022', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 47, code: null, name: 'Mr. Surendra', designation: 'Tailor', guardian: 'Shyam lal', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '1/11/2025', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 48, code: null, name: 'Ms. Anita Pal', designation: 'Tailor', guardian: 'Sunil kumar', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '10/1/2022', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 49, code: null, name: 'Ms. Sonam', designation: 'Tailor', guardian: 'Pancham singh', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '3/10/2025', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 50, code: null, name: 'Ms. Manju', designation: 'Trainee', guardian: 'Bharat singh Aswal', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '1/1/2025', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 51, code: null, name: 'Mr. Khem Singh', designation: 'Tailor', guardian: 'Sumer chand', projectName: 'Tailoring', ownerUnit: 'RDI', projectOwner: 'Mrs. Usha Sigh', joiningDate: '9/4/2024', contractEndDate: null, postingLocation: 'Tailoring Unit', remarks: 'Per Piece Tailor' },
  { srNo: 52, code: null, name: 'Dr. Deepti Nagrath', designation: 'Project Scientist-I (Medical)', guardian: 'Mr. Ananya Sharma (Husband)', projectName: 'ICMR Task Force- CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jatanti Semwal', joiningDate: '7/23/2025', contractEndDate: '1/23/2026', postingLocation: 'Department of Community Medicine, HIMS', remarks: 'We have received an extension of 6 months. https://drive.google.com/file/d/1uknkz-WjB2a0AaLd5iM7m3HI-gxjsTzr/view?usp=drive_link' },
  { srNo: 53, code: null, name: 'Mr. Akash Krishali', designation: 'Project Assistant (Technical)', guardian: 'Mr. Gajendera Singh Krishali (Father)', projectName: 'ICMR Task Force- CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jatanti Semwal', joiningDate: '11/13/2025', contractEndDate: '5/12/2026', postingLocation: 'Community Medicine-HIMS', remarks: 'We have received an extension of 6 months. https://drive.google.com/file/d/1uknkz-WjB2a0AaLd5iM7m3HI-gxjsTzr/view?usp=drive_link' },
  { srNo: 54, code: null, name: 'Rahul Singh Bhidola', designation: 'DEO', guardian: 'Mr. Jitendra Kumar Singh Bhidola', projectName: 'Project-Hospital Basedcancer Registry in India-HBCR-DM', ownerUnit: 'CRC', projectOwner: 'Dr. Sunil Saini', joiningDate: '1/7/2025', contractEndDate: '3/31/2026', postingLocation: 'CRI', remarks: 'Project Extended till March 2026' },
  { srNo: 55, code: null, name: 'Prachi Negi', designation: 'Medical Social Worker', guardian: 'Mr. Rajendra Singh Negi', projectName: 'Project-Hospital Basedcancer Registry in India-HBCR-DM', ownerUnit: 'CRC', projectOwner: 'Dr. Sunil Saini', joiningDate: '1/9/2025', contractEndDate: '3/31/2026', postingLocation: 'CRI', remarks: 'Project Extended till March 2026' },
  { srNo: 56, code: null, name: 'Mr. Neelam Kukshal', designation: 'Supervisor', guardian: null, projectName: 'Wipro Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '9/1/2025', contractEndDate: '3/31/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 57, code: null, name: 'Ms. Bhawna Bist', designation: 'Office Assistant', guardian: 'Mr. Manoj Singh Bisht', projectName: 'Wipro Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '9/1/2025', contractEndDate: '3/31/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 58, code: null, name: 'Ms. Sheetal', designation: 'Supervisor', guardian: null, projectName: 'Wipro Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '9/1/2025', contractEndDate: '3/31/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 59, code: null, name: 'Ms. Tanu Rani', designation: 'Supervisor', guardian: 'Mr. Jitendra Kumar', projectName: 'Wipro Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '9/1/2025', contractEndDate: '3/31/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 60, code: null, name: 'Mr. Birendra Negi', designation: 'Pharmacist', guardian: 'Mr. Kunwar Singh', projectName: 'Wipro Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '9/1/2025', contractEndDate: '3/31/2026', postingLocation: 'RDI', remarks: null },
  { srNo: 61, code: null, name: 'Ms. Taru Dhasmana', designation: 'Trainee CSE LAB', guardian: 'Mr. Madhusudan Dhasmana', projectName: 'CSE Lab', ownerUnit: 'School of Science & Technology', projectOwner: 'Principal - SST', joiningDate: '5/1/2025', contractEndDate: '4/30/2026', postingLocation: 'SST', remarks: null },
  { srNo: 62, code: null, name: 'Ms. Sita Birthwal', designation: 'Teacher (Itharna)', guardian: 'Mr. Anil Singh', projectName: 'Aakhar', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '11/1/2021', contractEndDate: '3/31/2026', postingLocation: 'Itharna', remarks: null },
  { srNo: 63, code: null, name: 'Ms. Tannu', designation: 'Teacher (Laltapper)', guardian: 'Mr. Ranjeet Singh', projectName: 'Aakhar', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '3/1/2022', contractEndDate: '3/31/2026', postingLocation: 'Laltapper', remarks: null },
  { srNo: 64, code: null, name: 'Ms. Manorma Rawat', designation: 'Teacher (Mayakund)', guardian: 'Mr. Suraj Singh', projectName: 'Aakhar', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '3/1/2022', contractEndDate: '3/31/2026', postingLocation: 'Mayakund', remarks: null },
  { srNo: 65, code: null, name: 'Mr. Saurabh Rawat', designation: 'Teacher (Athoorwala Gujjar basti)', guardian: 'Mr. Raghuveer Singh', projectName: 'Aakhar', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '8/1/2025', contractEndDate: '10/31/2025', postingLocation: 'Athoorwala Gujjar Basti', remarks: null },
  { srNo: 66, code: null, name: 'Ms. Rinkal', designation: 'Teacher (Nagthat)', guardian: 'Mr. Raju Das', projectName: 'Aakhar', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '12/1/2022', contractEndDate: '3/31/2026', postingLocation: 'Nagthat', remarks: null },
  { srNo: 67, code: null, name: 'Mr. Firoj Khan', designation: 'Teacher (Manimai Gujjar basti)', guardian: 'Mr. Babu Husain', projectName: 'Aakhar', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '8/1/2025', contractEndDate: '10/31/2025', postingLocation: 'Manimai Gujjar Basti', remarks: null },
  { srNo: 68, code: null, name: 'Ms. Anjali', designation: 'Teacher (Hindolakhal)', guardian: 'Mr. Mehar Singh Negi', projectName: 'Aakhar', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '4/1/2025', contractEndDate: '3/31/2026', postingLocation: 'Hindolakhal', remarks: null },
  { srNo: 69, code: null, name: 'Mr. Amar Singh Negi', designation: 'Volunteer', guardian: 'Mr. Chandan Singh Negi', projectName: 'NSIL Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '4/1/2025', contractEndDate: '3/31/2026', postingLocation: 'Nagthat', remarks: null },
  { srNo: 70, code: null, name: 'Mr. Kirpal Singh', designation: 'Volunteer', guardian: 'Mr. Amar Singh Rathor', projectName: 'NSIL Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '4/1/2025', contractEndDate: '3/31/2026', postingLocation: 'Nagthat', remarks: null },
  { srNo: 71, code: null, name: 'Ms. Hemlata Gaur', designation: 'Volunteer', guardian: 'Mr. Ashish Gaur', projectName: 'DMT Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '6/15/2025', contractEndDate: '12/31/2025', postingLocation: 'Doiwala block', remarks: null },
  { srNo: 72, code: null, name: 'Ms. Sonam', designation: 'Volunteer', guardian: 'Mr. Ved Prakash', projectName: 'DMT Project', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '6/12/2025', contractEndDate: '12/31/2025', postingLocation: 'Bahadrabad', remarks: null },
  { srNo: 73, code: null, name: 'Dr. Deepika Khanduja', designation: 'Research Associate and Stroke Counsellor', guardian: 'Dr. Ankit Batra', projectName: 'Hospital Based stroke Registry under ICMR', ownerUnit: 'HIMS', projectOwner: 'Dr. Deepak Goel', joiningDate: '9/2/2024', contractEndDate: '9/1/2029', postingLocation: 'Department of Neurology', remarks: null },
  { srNo: 74, code: null, name: 'Mr. Nikhil Kashyap', designation: 'J.R.F', guardian: 'Mr. Ravindra Kashyap', projectName: '"Epidemiological study of Dementia in Uttarakhand: A comprehensive Approach."', ownerUnit: 'HIMS', projectOwner: 'Dr. Ashwani Bhat', joiningDate: '2/1/2025', contractEndDate: '8/31/2026', postingLocation: 'Department of Neurology', remarks: null },
  { srNo: 75, code: null, name: 'Mr. Rajat Kala', designation: 'Project Assistant', guardian: 'Lt. Devendra Prasad Kala', projectName: 'Investigating Microglia Lipid Droplets Involvement in Glioblastoma', ownerUnit: 'HIMS', projectOwner: 'Dr. Kanchan Bisht', joiningDate: '6/6/2025', contractEndDate: '7/20/2026', postingLocation: 'Department of Neurology', remarks: null },
  { srNo: 76, code: null, name: 'Mr. Ajay Singh Rawat', designation: 'Data Entry Operator', guardian: 'Mr. Devpal Singh Rawat', projectName: 'Hospital Based stroke Registry under ICMR', ownerUnit: 'HIMS', projectOwner: 'Dr. Deepak Goel', joiningDate: '2/26/2025', contractEndDate: '2/25/2026', postingLocation: 'Department of Neurology', remarks: null },
  { srNo: 77, code: null, name: 'Mr. Rahul Pal', designation: 'Lab Assistant', guardian: 'Mr. Greetram', projectName: 'BPaL Resistance: Genotype-Phenotype Correlation in M. tuberculosis', ownerUnit: 'School of Biosciences', projectOwner: 'Dr. Divya Anthwal', joiningDate: '10/1/2025', contractEndDate: '9/30/2026', postingLocation: 'School of Biosciences (Microbiology)', remarks: null },
  { srNo: 78, code: null, name: 'Mr. Ashish Dabral', designation: 'Statistical Assistant', guardian: 'Late Rajendra Prasad', projectName: 'National Tuberclusis Elimination Programme (NTEP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '8/8/2011', contractEndDate: '3/31/2026', postingLocation: 'Respiratory Medicine', remarks: '(Yearly Renewal)' },
  { srNo: 79, code: null, name: 'Mr. Shambhu Prasad', designation: 'DRTB Counsellor', guardian: 'Shri Raghunath Prasd', projectName: 'National Tuberclusis Elimination Programme (NTEP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '18-02-2015', contractEndDate: '3/31/2026', postingLocation: 'Respiratory Medicine', remarks: '(Yearly Renewal)' },
  { srNo: 80, code: null, name: 'Mr. Krishan Kant Petwal', designation: 'TBHV', guardian: 'Late Jagat Ram Petwal', projectName: 'National Tuberclusis Elimination Programme (NTEP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '6/2/2008', contractEndDate: '3/31/2026', postingLocation: 'Respiratory Medicine', remarks: '(Yearly Renewal)' },
  { srNo: 81, code: null, name: 'Mr. Suman Prasad Gairola', designation: 'Lab. Technician', guardian: 'Late Narottam Prasad', projectName: 'National Tuberclusis Elimination Programme (NTEP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '6/2/2008', contractEndDate: '3/31/2026', postingLocation: 'Microbiology', remarks: '(Yearly Renewal)' },
  { srNo: 82, code: null, name: 'Mr. Mahabeer Singh Aswal', designation: 'Counsellor-ICTC', guardian: 'Late Jawahar Singh Aswal', projectName: 'National AIDS Control Program (NACP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '26-10-2010', contractEndDate: '3/31/2026', postingLocation: 'ICTC', remarks: '(Yearly Renewal)' },
  { srNo: 83, code: null, name: 'Mr. Manish Chandra Thapliyal', designation: 'Lab. Technician-ICTC', guardian: 'Shri Suresh Chandra Thapliyal', projectName: 'National AIDS Control Program (NACP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '28-05-2012', contractEndDate: '3/31/2026', postingLocation: 'Microbiology', remarks: '(Yearly Renewal)' },
  { srNo: 84, code: null, name: 'Mr. Balak Ram Newley', designation: 'Lab. Technician-SRC', guardian: 'Shri Janardan Prasad Newly', projectName: 'National AIDS Control Program (NACP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '12/1/2015', contractEndDate: '3/31/2026', postingLocation: 'Microbiology', remarks: '(Yearly Renewal)' },
  { srNo: 85, code: null, name: 'Mr. Amit Goyal', designation: 'Counsellor-DSRC', guardian: 'Shri Panna Lal Goyal', projectName: 'National AIDS Control Program (NACP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '25-7-2011', contractEndDate: '3/31/2026', postingLocation: 'ICTC', remarks: '(Yearly Renewal)' },
  { srNo: 86, code: null, name: 'Mrs. Priyanka Saklani', designation: 'Lab. Technician', guardian: 'Shri Kapil Saklani', projectName: 'Blood Transfusion Service (BTS)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '22-04-2016', contractEndDate: '3/31/2026', postingLocation: 'Blood Bank', remarks: '(Yearly Renewal)' },
  { srNo: 87, code: null, name: 'Mrs. Deepti Uniyal', designation: 'Technical Officer-SRL', guardian: 'Shri Sachin Joshi', projectName: 'National AIDS Control Program (NACP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '5/11/2023', contractEndDate: '3/31/2026', postingLocation: 'Microbiology', remarks: '(Yearly Renewal)' },
  { srNo: 88, code: null, name: 'Mrs. Vandana Ghildiyal', designation: 'Lab Technician-SRL', guardian: 'Shri Krishna Bangwal', projectName: 'National AIDS Control Program (NACP)', ownerUnit: 'Himalayan Hospital', projectOwner: 'Medical Superintendent', joiningDate: '5/11/2023', contractEndDate: '3/31/2026', postingLocation: 'Microbiology', remarks: '(Yearly Renewal)' },
  { srNo: 89, code: null, name: 'Ms. Disha Pal', designation: 'J.R.F', guardian: 'Mr. Yashpal Singh', projectName: 'PTLD - PR', ownerUnit: 'Yoga Science', projectOwner: 'Dr. Saloni Malik', joiningDate: '11/4/2025', contractEndDate: '11/3/2026', postingLocation: 'Yoga Sciences', remarks: null },
  { srNo: 90, code: null, name: 'Dr. Induja Mishra', designation: 'Program Professional (PP) - I', guardian: 'Mr. Nilesh Pandey', projectName: 'Empoering Rural Women Health, Well- Being, and Socio-Economic Upliftment', ownerUnit: 'HIMS', projectOwner: 'Dr. Kanchan Bisht', joiningDate: '11/4/2025', contractEndDate: '11/3/2026', postingLocation: 'Neurology', remarks: null },
  { srNo: 91, code: null, name: 'Mr. Vinayak Kotiyal', designation: 'Field worker/Scientific Administrative Assistant', guardian: 'Mr. Vishwanath Kotiyal', projectName: 'Empoering Rural Women Health, Well- Being, and Socio-Economic Upliftment', ownerUnit: 'HIMS', projectOwner: 'Dr. Kanchan Bisht', joiningDate: '10/30/2025', contractEndDate: '10/29/2026', postingLocation: 'Neurology', remarks: null },
  { srNo: 92, code: null, name: 'Dr. Swarna S R.', designation: 'Program Assistant (PA) - I', guardian: 'Mr. Radhakrishnan G.', projectName: 'Empoering Rural Women Health, Well- Being, and Socio-Economic Upliftment', ownerUnit: 'HIMS', projectOwner: 'Dr. Kanchan Bisht', joiningDate: '11/6/2025', contractEndDate: '11/5/2026', postingLocation: 'Neurology', remarks: null },
  { srNo: 93, code: null, name: 'Shrishti Badola', designation: 'Field Investigator', guardian: 'Mr. Chandra Mohan Badola', projectName: 'ICMR-Project-CRISPI', ownerUnit: 'HIMS', projectOwner: 'Dr. Jatanti Semwal', joiningDate: '11/1/2025', contractEndDate: '5/30/2026', postingLocation: 'Community Medicine-HIMS', remarks: "Project Extend for six months as per the mail on 24-11-2025 from Dr. Jayanti Semwal Ma'am" },
  { srNo: 94, code: null, name: 'Ankit Kothari', designation: 'Field Investigator', guardian: 'Mr. Suresh Prasad Kothari', projectName: 'ICMR-Project-CRISPI', ownerUnit: 'HIMS', projectOwner: 'Dr. Jatanti Semwal', joiningDate: '11/1/2025', contractEndDate: '5/30/2026', postingLocation: 'Community Medicine-HIMS', remarks: "Project Extend for six months as per the mail on 24-11-2025 from Dr. Jayanti Semwal Ma'am" },
  { srNo: 95, code: null, name: 'Bishant Negi', designation: 'Project Assistant Statistics', guardian: 'Mr. Jaipal Negi', projectName: 'ICMR-Project-CRISPI', ownerUnit: 'HIMS', projectOwner: 'Dr. Jatanti Semwal', joiningDate: '11/1/2025', contractEndDate: '5/30/2026', postingLocation: 'Community Medicine, HIMS', remarks: "Project Extend for six months as per the mail on 24-11-2025 from Dr. Jayanti Semwal Ma'am" },
  { srNo: 96, code: null, name: 'Dr. Shalini Sharma', designation: 'Project Research Scientist (Non-Medical)', guardian: 'Mr. H. C. Sharma', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '1/2/2026', contractEndDate: '1/1/2027', postingLocation: 'RDI', remarks: null },
  { srNo: 97, code: null, name: 'Ms. Jasmeet Kaur', designation: 'Project Technical Support I', guardian: 'Mr. Ravinder Singh', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '1/2/2026', contractEndDate: '1/1/2027', postingLocation: 'RDI', remarks: null },
  { srNo: 98, code: null, name: 'Ms. Vaishali', designation: 'Project Technical Support I', guardian: 'Mr. Manwender Singh', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '1/3/2026', contractEndDate: '1/2/2027', postingLocation: 'RDI', remarks: null },
  { srNo: 99, code: null, name: 'Ms. Manisha', designation: 'Alumni Relationship Coordinator', guardian: 'Mr. Rajendra Kumar', projectName: 'Alumni Association', ownerUnit: '', projectOwner: '', joiningDate: '1/28/2026', contractEndDate: '1/27/2027', postingLocation: 'Alumni Cell', remarks: null },
  { srNo: 100, code: null, name: 'Ms. Preeti Chand', designation: 'Project Staff Nurse III (clinical)', guardian: 'Mr. Prem Chand', projectName: 'SANKALP - ICMR', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '4/1/2026', contractEndDate: '3/31/2027', postingLocation: 'RDI', remarks: null },
  { srNo: 101, code: null, name: 'Dr. Rohit Deoli', designation: 'Assistant Program Manager', guardian: 'Mr. Brijmohan Deoli', projectName: 'CSR Project - SBI', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '4/1/2026', contractEndDate: '3/31/2027', postingLocation: 'RDI', remarks: null },
  { srNo: 102, code: null, name: 'Mr. Nikhil Kashyap', designation: 'Program Manager', guardian: 'Mr. Om Prakash Maurya', projectName: 'CSR Project - SBI', ownerUnit: 'RDI', projectOwner: 'Dr. Rajeev Bijalwan', joiningDate: '4/15/2026', contractEndDate: '4/14/2027', postingLocation: 'RDI', remarks: null },
  { srNo: 103, code: null, name: 'Mr. Ajay Singh', designation: 'Data Entry Operator', guardian: 'Mr. Bharat Singh', projectName: 'ICMR - Capacity Building for Palliative Care in 10 Hospitals in North India', ownerUnit: 'CCRC', projectOwner: 'Dr. Abhishek Kandwal', joiningDate: '2/16/2026', contractEndDate: '2/15/2027', postingLocation: 'CCRC', remarks: null },
  { srNo: 104, code: null, name: 'Mr. Vishnu Tripathi', designation: 'Junior research fellow', guardian: 'Mr. Vishwa Deepak Tripathi', projectName: 'HistoAI: Contextual Historical Data Repository with LLM-Powered Search', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: '3/6/2026', contractEndDate: '12/20/2026', postingLocation: 'SST', remarks: null },
  { srNo: 105, code: null, name: 'Mr. Gaurav Kumar', designation: 'Junior research fellow', guardian: 'Mr. Shambhu Sah', projectName: 'HistoAI: Contextual Historical Data Repository with LLM-Powered Search', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: '3/6/2026', contractEndDate: '12/20/2026', postingLocation: 'SST', remarks: null },
  { srNo: 106, code: null, name: 'Mr. Pragyananda Sahoo', designation: 'Junior research fellow', guardian: 'Mr. Prafulla Kumar Sahoo', projectName: 'AURA: AI-Enabled Unified Reporting for Accounting', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: '3/6/2026', contractEndDate: '12/20/2026', postingLocation: 'SST', remarks: null },
  { srNo: 107, code: null, name: 'Mr. Prakhar Joshi', designation: 'Junior research fellow', guardian: 'Mr. Santosh Kumar Joshi', projectName: 'HistoAI: Contextual Historical Data Repository with LLM-Powered Search', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: '3/6/2026', contractEndDate: '12/20/2026', postingLocation: 'SST', remarks: null },
  { srNo: 108, code: null, name: 'Dr. Princy Gupta', designation: 'Coordinator', guardian: null, projectName: 'Wipro Care Project', ownerUnit: '', projectOwner: 'Dr. Nitesh Kaushik', joiningDate: '6/26/2026', contractEndDate: null, postingLocation: 'RDI', remarks: null },
  { srNo: 109, code: null, name: 'Ms. Tanisha Joshi', designation: 'Project Associate - I', guardian: null, projectName: 'Anusandhan National Research foundation', ownerUnit: '', projectOwner: 'Dr. Kanchan Bisht', joiningDate: '8/1/2026', contractEndDate: '31.07-2027', postingLocation: 'RDI', remarks: null },
  { srNo: 110, code: null, name: 'Dr. Sakshi Sharma', designation: 'Research assistant', guardian: null, projectName: 'Effectiveness of Brahamgiri Prananyam in Enhancing wound healing', ownerUnit: 'SYS', projectOwner: 'Dr Mala Tripathi', joiningDate: '8/1/2026', contractEndDate: '31.07-2027', postingLocation: 'RDI', remarks: null },
  { srNo: 111, code: null, name: 'Mr. Rahul Pal', designation: 'Lab Assistant', guardian: null, projectName: 'DHR Starpup Grant-', ownerUnit: 'HIMS', projectOwner: 'Dr. Divya Anthwal', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Microbiology', remarks: null },
  { srNo: 112, code: null, name: 'Ms. Taru Dhasmana', designation: 'Trainee-CSE Lab', guardian: null, projectName: 'SST', ownerUnit: 'SST', projectOwner: 'Dr. Pramod Kumar', joiningDate: null, contractEndDate: null, postingLocation: 'SST', remarks: null },
  { srNo: 113, code: null, name: 'Ms. Vishakha Chaturvedi', designation: 'Microbiology', guardian: null, projectName: 'ICMR Project', ownerUnit: 'Depatment of Microbiology', projectOwner: 'Dr. Garima Mittal', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Microbiology', remarks: null },
  { srNo: 114, code: null, name: 'Mr. Kshitiz Purohit', designation: 'Microbiology', guardian: null, projectName: 'ICMR Project', ownerUnit: 'Depatment of Microbiology', projectOwner: 'Dr. Garima Mittal', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Microbiology', remarks: null },
  { srNo: 115, code: null, name: 'Mr. Mukul Yadav', designation: 'Microbiology', guardian: null, projectName: 'ICMR Project', ownerUnit: 'Depatment of Microbiology', projectOwner: 'Dr. Garima Mittal', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Microbiology', remarks: null },
  { srNo: 116, code: null, name: 'Ms. Tanisha Joshi', designation: '-', guardian: null, projectName: 'ANRF/ARG Project', ownerUnit: 'Neurology', projectOwner: 'Dr. Kanchan Bisht', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Neurology', remarks: null },
  { srNo: 117, code: '8289', name: 'Mr. Anas', designation: 'Executive', guardian: null, projectName: 'Community Health Services', ownerUnit: 'Community Health Services', projectOwner: 'Mr. Prashast Bisht', joiningDate: null, contractEndDate: null, postingLocation: 'Community Health Services', remarks: null },
  { srNo: 118, code: '8288', name: 'Ms. Muskan', designation: 'Executive', guardian: null, projectName: 'Community Health Services', ownerUnit: 'Community Health Services', projectOwner: 'Mr. Prashast Bisht', joiningDate: null, contractEndDate: null, postingLocation: 'Community Health Services', remarks: null },
  { srNo: 119, code: '8371', name: 'Mr. Sohan Rawat', designation: 'Executive', guardian: null, projectName: 'Community Health Services', ownerUnit: 'Community Health Services', projectOwner: 'Mr. Prashast Bisht', joiningDate: null, contractEndDate: null, postingLocation: 'Community Health Services', remarks: null },
  { srNo: 120, code: '8385', name: 'Mr. Devvrat', designation: 'Executive', guardian: null, projectName: 'Ayurvedic Centre', ownerUnit: 'Community Health Services', projectOwner: 'Mr. Prashast Bisht', joiningDate: null, contractEndDate: null, postingLocation: 'Community Health Services', remarks: null },
  { srNo: 121, code: null, name: 'Mr. Ayush Dhasmana', designation: 'Junior Engineer (Civil) Apprentice', guardian: null, projectName: 'IDMD-Engineering', ownerUnit: 'SRHU', projectOwner: 'Mr. RPS Rawat', joiningDate: null, contractEndDate: null, postingLocation: 'Engineering', remarks: null },
  { srNo: 122, code: null, name: 'Mr. Ajay Singh', designation: 'Data Entry Operator', guardian: null, projectName: 'Billing Capacity of Palllative care seriecs- Suffering in patients with Chronice debilitation conditons', ownerUnit: 'CRI', projectOwner: 'Dr. Abhishek Kandawal', joiningDate: null, contractEndDate: null, postingLocation: 'CRI', remarks: null },
  { srNo: 123, code: null, name: 'Ms. Prachi Negi', designation: 'Medical Social Worker-JRF', guardian: null, projectName: 'Hospital Basedcancer Registry in India-HBCR-DM Project', ownerUnit: 'CRI', projectOwner: 'Dr. Sunil Sani', joiningDate: null, contractEndDate: null, postingLocation: 'CRI', remarks: null },
  { srNo: 124, code: null, name: 'Mr. Rahul Singh Bhidola', designation: 'Data Entry Operator', guardian: null, projectName: 'Hospital Basedcancer Registry in India-HBCR-DM Project', ownerUnit: 'CRI', projectOwner: 'Dr. Sunil Sani', joiningDate: null, contractEndDate: null, postingLocation: 'CRI', remarks: null },
  { srNo: 125, code: null, name: 'Mr. Rajeev Dwivedi', designation: 'Jr. Assistant Researcher', guardian: null, projectName: 'Internship Programme- Earn while you learn Scheme-SRHUJAR)', ownerUnit: 'SRHU', projectOwner: 'Dr. Vivek Kumar', joiningDate: null, contractEndDate: null, postingLocation: 'SBS', remarks: null },
  { srNo: 126, code: null, name: 'Dr. Deepti Nagrath', designation: 'Project Scientist-1', guardian: null, projectName: 'CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jayanti Samwal', joiningDate: null, contractEndDate: null, postingLocation: 'Community Medicine', remarks: null },
  { srNo: 127, code: null, name: 'Ms. Akash Krishali', designation: 'Project Assistant Technical', guardian: null, projectName: 'CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jayanti Samwal', joiningDate: null, contractEndDate: null, postingLocation: 'Community Medicine', remarks: null },
  { srNo: 128, code: null, name: 'Mr. Pravesh Bhatt', designation: 'Project Assistant Statistics', guardian: null, projectName: 'CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jayanti Samwal', joiningDate: null, contractEndDate: null, postingLocation: 'Community Medicine', remarks: null },
  { srNo: 129, code: null, name: 'Mr. Ankit Kothari', designation: 'Field Investigator', guardian: null, projectName: 'CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jayanti Samwal', joiningDate: null, contractEndDate: null, postingLocation: 'Community Medicine', remarks: null },
  { srNo: 130, code: null, name: 'Mr. Keshav Krishali', designation: 'Field Investigator', guardian: null, projectName: 'CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jayanti Samwal', joiningDate: null, contractEndDate: null, postingLocation: 'Community Medicine', remarks: null },
  { srNo: 131, code: null, name: 'Ms. Vaishali', designation: 'Field Investigator', guardian: null, projectName: 'CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jayanti Samwal', joiningDate: null, contractEndDate: null, postingLocation: 'Community Medicine', remarks: null },
  { srNo: 132, code: null, name: 'Ms. Pallavi', designation: 'Field Investigator', guardian: null, projectName: 'CRISPI Project', ownerUnit: 'HIMS', projectOwner: 'Dr. Jayanti Samwal', joiningDate: null, contractEndDate: null, postingLocation: 'Community Medicine', remarks: null },
  { srNo: 133, code: null, name: 'Mr. Rajesh Chavan', designation: 'Consultant', guardian: null, projectName: 'Consultancy-', ownerUnit: 'SRHU', projectOwner: 'Mr. Piyush Dhayani', joiningDate: null, contractEndDate: null, postingLocation: 'SRHU', remarks: null },
  { srNo: 134, code: null, name: 'Mr. Yogesh Chauhan', designation: 'Assocate AI Engineer', guardian: null, projectName: 'Digital Upshot Pvt Ltd, New Delhi', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
  { srNo: 135, code: null, name: 'Mr. Aman Chamoli', designation: 'Assocate Application Developer', guardian: null, projectName: 'AdaptiLMS, Punjab', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
  { srNo: 136, code: null, name: 'Pragyanand Saho', designation: 'JRF', guardian: null, projectName: 'Digital Upshot Pvt Ltd, New Delhi', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
  { srNo: 137, code: null, name: 'Vishnu Tripati', designation: 'JRF', guardian: null, projectName: 'Digital Upshot Pvt Ltd, New Delhi', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
  { srNo: 138, code: null, name: 'Gaurav Kumar', designation: 'JRF', guardian: null, projectName: 'AiMarket, Mumbai', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
  { srNo: 139, code: null, name: 'Aman Chamoli', designation: 'Assocate Application Developer', guardian: null, projectName: 'AdaptiLMS, Punjab', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
  { srNo: 140, code: null, name: 'Rishabh kumar Mandal', designation: 'Digital Marketing Engineer', guardian: null, projectName: 'AiMarket, Mumbai', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
  { srNo: 141, code: null, name: 'Yogesh Chauhan', designation: 'Assocate AI Engineer', guardian: null, projectName: 'Digital Upshot Pvt Ltd, New Delhi', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
  { srNo: 142, code: null, name: 'Prakhar Joshi', designation: 'JRF', guardian: null, projectName: 'SRHU, Dehradun', ownerUnit: 'SST', projectOwner: 'Dr. Neel Mani', joiningDate: null, contractEndDate: null, postingLocation: 'Department of Computer Science, SST, SRHU', remarks: null },
];

const RAW_VISITING_FACULTY: StaffRow[] = [
  { srNo: 143, code: null, name: 'Mr. Harsh Agarwal', designation: 'Visiting Faculty', guardian: null, projectName: 'Visiting Faculty Program - SST', ownerUnit: 'SST', projectOwner: 'Director-SST', joiningDate: null, contractEndDate: null, postingLocation: 'SST', remarks: 'Visiting Faculty', employmentType: 'VISITING_FACULTY' },
  { srNo: 144, code: null, name: 'Mr. Ashish Gupta', designation: 'Visiting Faculty', guardian: null, projectName: 'Visiting Faculty Program - SST', ownerUnit: 'SST', projectOwner: 'Director-SST', joiningDate: null, contractEndDate: null, postingLocation: 'SST', remarks: 'Visiting Faculty', employmentType: 'VISITING_FACULTY' },
  { srNo: 145, code: null, name: 'Dr. Vinod Kumar', designation: 'Advisor', guardian: null, projectName: 'Visiting Faculty Program - SST', ownerUnit: 'SST', projectOwner: 'Director-SST', joiningDate: null, contractEndDate: '30/11/2026', postingLocation: 'SST', remarks: 'Visiting Faculty / Advisor', employmentType: 'ADVISOR' },
  { srNo: 146, code: null, name: 'Mr. Faby Mathew', designation: 'Visiting Faculty', guardian: null, projectName: 'Visiting Faculty Program - SST', ownerUnit: 'SST', projectOwner: 'Director-SST', joiningDate: null, contractEndDate: null, postingLocation: 'SST', remarks: 'Visiting Faculty', employmentType: 'VISITING_FACULTY' },
  { srNo: 147, code: null, name: 'Dr. Ankit Pandey', designation: 'Visiting Faculty', guardian: null, projectName: 'Visiting Faculty Program - SBS', ownerUnit: 'SBS', projectOwner: 'Director-SBS', joiningDate: null, contractEndDate: null, postingLocation: 'SBS', remarks: 'Visiting Faculty', employmentType: 'VISITING_FACULTY' },
  { srNo: 148, code: null, name: 'Mr. Kaushlendra Gupta', designation: 'Visiting Faculty', guardian: null, projectName: 'Visiting Faculty Program - HIMS', ownerUnit: 'HIMS', projectOwner: 'Principal Office -HIMS', joiningDate: null, contractEndDate: null, postingLocation: 'HIMS', remarks: 'Visiting Faculty', employmentType: 'VISITING_FACULTY' },
];

async function main() {
  const allRows = [...RAW_PROJECT_STAFF, ...RAW_VISITING_FACULTY];

  // Fetch core login accounts we MUST preserve
  const coreUsers = await prisma.userManager.findMany({
    select: { user_id: true, username: true, employee_id: true },
    orderBy: { user_id: 'asc' },
  });
  const coreEmployeeIds = coreUsers.map((u) => u.employee_id);
  const adminUser = coreUsers.find((u) => u.username === 'admin') || coreUsers[0];
  const hrUser = coreUsers.find((u) => u.username === 'test_HR') || adminUser;
  if (!adminUser || !hrUser) {
    throw new Error('Expected core user accounts (admin / test_HR) in user_manager.');
  }

  console.log(`Clearing previous data (keeping ${coreUsers.length} login accounts)...`);

  // 1. Delete transactional & old project/staff tables in FK-safe order
  await prisma.auditLog.deleteMany({});
  await prisma.attendanceEntry.deleteMany({});
  await prisma.attendanceSubmission.deleteMany({});
  await prisma.projectAllocation.deleteMany({});
  await prisma.projectDocument.deleteMany({});
  await prisma.recruitmentOutcome.deleteMany({});
  await prisma.requisitionApproval.deleteMany({});
  await prisma.manpowerRequisition.deleteMany({});
  await prisma.employeeContractHistory.deleteMany({});
  await prisma.employeeTransferHistory.deleteMany({});
  await prisma.employeeSkillBridgeTable.deleteMany({});
  await prisma.projectMaster.deleteMany({});
  await prisma.employeeMaster.deleteMany({
    where: { employee_id: { notIn: coreEmployeeIds } },
  });
  await prisma.skillMaster.deleteMany({});

  // 2. Ensure Administration & HR units exist so we can cleanly re-link core users before deleting old depts/units/designations
  const deptIds = new Map<string, number>();
  const unitIds = new Map<string, number>();

  for (const [deptName, units] of Object.entries(DEPARTMENTS)) {
    const dept = await prisma.departmentMaster.upsert({
      where: { department_name: deptName },
      update: { is_active: true, updated_by: adminUser.user_id },
      create: { department_name: deptName, is_active: true, updated_by: adminUser.user_id },
    });
    deptIds.set(deptName, dept.department_id);

    for (const unitName of units) {
      const unit = await prisma.unitMaster.upsert({
        where: { department_id_unit_name: { department_id: dept.department_id, unit_name: unitName } },
        update: { is_active: true, updated_by: adminUser.user_id },
        create: {
          department_id: dept.department_id,
          unit_name: unitName,
          is_active: true,
          updated_by: adminUser.user_id,
        },
      });
      unitIds.set(unitName, unit.unit_id);
    }
  }

  // Re-link core login employees to real Admin/HR/RDI units
  const coreUnitMap: Record<string, string> = {
    admin: 'Administration',
    test_HR: 'Human Resources',
    test_PM: 'RDI',
  };
  for (const u of coreUsers) {
    const targetUnitId = unitIds.get(coreUnitMap[u.username] || 'Administration')!;
    await prisma.employeeMaster.update({
      where: { employee_id: u.employee_id },
      data: { unit_id: targetUnitId },
    });
  }

  // Now delete old test units, departments, and non-system designations
  const validUnitIds = Array.from(unitIds.values());
  const validDeptIds = Array.from(deptIds.values());
  await prisma.unitMaster.deleteMany({ where: { unit_id: { notIn: validUnitIds } } });
  await prisma.departmentMaster.deleteMany({ where: { department_id: { notIn: validDeptIds } } });
  await prisma.designationMaster.deleteMany({
    where: {
      designation_name: { notIn: ['System Administrator', 'HR Manager', 'Project Manager'] },
    },
  });

  // 3. Seed practical skills aligned with the workbook domains (so employee forms & skill filters work cleanly)
  const skillNames = [
    'Clinical Research',
    'Public Health & Community Medicine',
    'Nursing & Clinical Care',
    'Data Entry & Registry',
    'Laboratory & Microbiology',
    'AI & Software Development',
    'Field Survey & Mobilization',
    'Vocational & Tailoring Training',
    'Teaching & Counseling',
    'Project Coordination',
  ];
  for (const s of skillNames) {
    await prisma.skillMaster.create({
      data: { skill_name: s, is_active: true, updated_by: hrUser.user_id },
    });
  }

  // 4. Create all unique designations from workbook + PIs
  const desigIds = new Map<string, number>();
  const existingDesigs = await prisma.designationMaster.findMany();
  for (const d of existingDesigs) {
    desigIds.set(d.designation_name, d.designation_id);
  }

  for (const row of allRows) {
    const desigName = normalizeDesignation(row.designation);
    if (!desigIds.has(desigName)) {
      const created = await prisma.designationMaster.create({
        data: { designation_name: desigName, is_active: true, updated_by: hrUser.user_id },
      });
      desigIds.set(desigName, created.designation_id);
    }
  }

  // 5. Create Project Owner (PI) EmployeeMaster records
  const ownerEmpIds = new Map<string, number>();
  const piDesigId = desigIds.get('Project Manager')!;

  for (const row of allRows) {
    const owner = normalizeOwner(row.projectOwner, row.projectName);
    if (!ownerEmpIds.has(owner.code)) {
      const emp = await prisma.employeeMaster.create({
        data: {
          employee_code: owner.code,
          employee_name: owner.name,
          employee_email: null,
          employment_type: 'PROJECT_OWNER',
          designation_id: piDesigId,
          unit_id: unitIds.get(owner.unit) || unitIds.get('SRHU')!,
          employee_joining_date: new Date(Date.UTC(2020, 0, 1)),
          employee_activity_status: 'ACTIVE',
          is_active: true,
          created_by: hrUser.user_id,
          updated_by: hrUser.user_id,
        },
      });
      ownerEmpIds.set(owner.code, emp.employee_id);
    }
  }

  // 6. Deduplicate & create staff EmployeeMaster records (guardian-aware!)
  // Key by canonicalName + optional guardian differentiation for known homonyms
  const staffEmpIds = new Map<string, number>();
  let staffSeq = 1;
  let vfSeq = 1;

  function resolvePersonKey(row: StaffRow): string {
    const { canonicalKey } = normalizeName(row.name);
    const guardianLower = (row.guardian || '').trim().toLowerCase();

    // Known homonyms distinguished by guardian / project domain
    if (canonicalKey === 'nikhil kashyap') {
      return guardianLower.includes('om prakash') ? 'nikhil kashyap::om' : 'nikhil kashyap::ravindra';
    }
    if (canonicalKey === 'gaurav kumar') {
      return guardianLower.includes('pooran') ? 'gaurav kumar::pooran' : 'gaurav kumar::shambhu';
    }
    if (canonicalKey === 'tannu') {
      return guardianLower.includes('ashok') ? 'tannu::ashok' : 'tannu::ranjeet';
    }
    if (canonicalKey === 'sonam') {
      return guardianLower.includes('pancham') ? 'sonam::pancham' : 'sonam::ved';
    }
    if (canonicalKey === 'vaishali') {
      return guardianLower.includes('manwender') ? 'vaishali::manwender' : 'vaishali::crispi';
    }
    return canonicalKey;
  }

  // Pre-compute earliest joining date and best metadata per unique employee
  const employeeMeta = new Map<string, {
    code: string;
    name: string;
    guardian: string | null;
    designation: string;
    unit: string;
    postingLocation: string | null;
    joiningDate: Date;
    contractEndDate: Date | null;
    employmentType: string;
  }>();

  for (const row of allRows) {
    const personKey = resolvePersonKey(row);
    const { display } = normalizeName(row.name);
    const desigName = normalizeDesignation(row.designation);
    const unitName = mapUnit(row.ownerUnit, row.projectName);
    const parsedJoin = parseExcelDate(row.joiningDate);
    const parsedEnd = parseExcelDate(row.contractEndDate);
    const empType = inferEmploymentType(desigName, row.remarks, row.employmentType);
    const cleanLoc = row.postingLocation?.trim() || null;

    const existing = employeeMeta.get(personKey);
    if (!existing) {
      const code = row.code
        ? row.code
        : row.employmentType
          ? `VF-${String(vfSeq++).padStart(3, '0')}`
          : `STF-${String(staffSeq++).padStart(3, '0')}`;
      employeeMeta.set(personKey, {
        code,
        name: display,
        guardian: row.guardian && row.guardian !== '-' ? row.guardian.trim() : null,
        designation: desigName === 'Project Staff' ? 'Project Associate - I' : desigName,
        unit: unitName,
        postingLocation: cleanLoc,
        joiningDate: parsedJoin || new Date(Date.UTC(2025, 0, 1)),
        contractEndDate: parsedEnd,
        employmentType: empType,
      });
    } else {
      if (!existing.guardian && row.guardian && row.guardian !== '-') {
        existing.guardian = row.guardian.trim();
      }
      if (!existing.postingLocation && cleanLoc) {
        existing.postingLocation = cleanLoc;
      }
      if (parsedJoin && parsedJoin < existing.joiningDate) {
        existing.joiningDate = parsedJoin;
      }
      if (parsedEnd && (!existing.contractEndDate || parsedEnd > existing.contractEndDate)) {
        existing.contractEndDate = parsedEnd;
      }
    }
  }

  // Ensure fallback designation exists if needed
  if (!desigIds.has('Project Associate - I')) {
    const d = await prisma.designationMaster.create({
      data: { designation_name: 'Project Associate - I', is_active: true, updated_by: hrUser.user_id },
    });
    desigIds.set('Project Associate - I', d.designation_id);
  }

  for (const [personKey, meta] of employeeMeta.entries()) {
    const desigId = desigIds.get(meta.designation) || desigIds.get('Project Staff')!;
    const emp = await prisma.employeeMaster.create({
      data: {
        employee_code: meta.code,
        employee_name: meta.name,
        employee_email: null,
        guardian_name: meta.guardian,
        job_posting_location: meta.postingLocation || 'SRHU',
        employment_type: meta.employmentType,
        designation_id: desigId,
        unit_id: unitIds.get(meta.unit) || unitIds.get('SRHU')!,
        employee_joining_date: meta.joiningDate,
        contract_end_date: meta.contractEndDate,
        employee_activity_status: 'ACTIVE',
        is_active: true,
        created_by: hrUser.user_id,
        updated_by: hrUser.user_id,
      },
    });
    staffEmpIds.set(personKey, emp.employee_id);
  }

  // 7. Create Projects grouped cleanly with earliest start date, latest end date, Owner Unit, and PI
  const projectMap = new Map<string, {
    code: string;
    name: string;
    unitId: number;
    managerId: number;
    startDate: Date;
    endDate: Date | null;
    hasOpenEnded: boolean;
  }>();

  for (const row of allRows) {
    const { name: projName, codeHint } = normalizeProjectKey(row.projectName);
    const owner = normalizeOwner(row.projectOwner, projName);
    const unitName = mapUnit(row.ownerUnit, projName);
    const start = parseExcelDate(row.joiningDate) || new Date(Date.UTC(2025, 0, 1));
    const end = parseExcelDate(row.contractEndDate);

    const existing = projectMap.get(projName);
    if (!existing) {
      projectMap.set(projName, {
        code: codeHint,
        name: projName,
        unitId: unitIds.get(unitName) || unitIds.get('SRHU')!,
        managerId: ownerEmpIds.get(owner.code)!,
        startDate: start,
        endDate: end,
        hasOpenEnded: end === null,
      });
    } else {
      if (start < existing.startDate) existing.startDate = start;
      if (end === null) {
        existing.hasOpenEnded = true;
        existing.endDate = null;
      } else if (!existing.hasOpenEnded && existing.endDate && end > existing.endDate) {
        existing.endDate = end;
      }
    }
  }

  const projectDbIds = new Map<string, { id: number; startDate: Date; endDate: Date | null }>();
  let projSeq = 1;

  for (const [projName, meta] of projectMap.entries()) {
    const finalCode = `PRJ-${String(projSeq++).padStart(4, '0')}`;

    // Ensure endDate is strictly > startDate if set
    let safeEnd = meta.hasOpenEnded ? null : meta.endDate;
    if (safeEnd && safeEnd <= meta.startDate) {
      safeEnd = new Date(meta.startDate.getTime() + 86_400_000);
    }

    const proj = await prisma.projectMaster.create({
      data: {
        project_code: finalCode,
        project_name: meta.name,
        owner_unit_id: meta.unitId,
        project_starting_date: meta.startDate,
        project_ending_date: safeEnd,
        activity_status: 'ACTIVE',
        project_manager_id: meta.managerId,
        is_active: true,
        created_by: hrUser.user_id,
        updated_by: hrUser.user_id,
      },
    });
    projectDbIds.set(projName, { id: proj.project_id, startDate: meta.startDate, endDate: safeEnd });
  }

  // 8. Create non-overlapping ProjectAllocations for each unique (employee, project) pair
  const allocatedPairs = new Set<string>();
  let allocCount = 0;

  for (const row of allRows) {
    const personKey = resolvePersonKey(row);
    const { name: projName } = normalizeProjectKey(row.projectName);
    const empId = staffEmpIds.get(personKey)!;
    const projInfo = projectDbIds.get(projName)!;
    const pairKey = `${empId}:${projInfo.id}`;

    // Skip duplicate Excel row for the exact same person & project (keeps primary row with fuller dates/remarks)
    if (allocatedPairs.has(pairKey)) continue;
    allocatedPairs.add(pairKey);

    let start = parseExcelDate(row.joiningDate) || projInfo.startDate;
    if (start < projInfo.startDate) start = projInfo.startDate;

    let end = parseExcelDate(row.contractEndDate);
    if (projInfo.endDate && (!end || end > projInfo.endDate)) {
      end = projInfo.endDate;
    }
    if (end && end < start) {
      end = start;
    }

    const desig = normalizeDesignation(row.designation);
    const roleLabel = desig === 'Project Staff' ? 'Project Associate' : desig;

    await prisma.projectAllocation.create({
      data: {
        employee_id: empId,
        project_id: projInfo.id,
        requisition_id: null,
        project_role: roleLabel.slice(0, 100),
        remuneration: null,
        allocation_status: 'ALLOCATED',
        allocation_start_date: start,
        allocation_end_date: end,
        posting_location: row.postingLocation?.trim() || null,
        remarks: row.remarks?.trim() || null,
        allocated_by: hrUser.user_id,
        is_active: true,
        created_by: hrUser.user_id,
        updated_by: hrUser.user_id,
      },
    });
    allocCount++;
  }

  console.log(
    JSON.stringify(
      {
        clearedAndImported: true,
        preservedLoginUsers: coreUsers.map((u) => u.username),
        departments: deptIds.size,
        units: unitIds.size,
        designations: desigIds.size,
        skills: skillNames.length,
        projectOwnersAdded: ownerEmpIds.size,
        uniqueStaffAndFacultyImported: staffEmpIds.size,
        projectsCreated: projectDbIds.size,
        allocationsCreated: allocCount,
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
