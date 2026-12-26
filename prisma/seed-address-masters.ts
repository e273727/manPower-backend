import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

const DISTRICTS_BY_STATE: Record<string, string[]> = {
  Uttarakhand: [
    'Almora',
    'Bageshwar',
    'Chamoli',
    'Champawat',
    'Dehradun',
    'Haridwar',
    'Nainital',
    'Pauri Garhwal',
    'Pithoragarh',
    'Rudraprayag',
    'Tehri Garhwal',
    'Udham Singh Nagar',
    'Uttarkashi',
  ],
  'Uttar Pradesh': [
    'Agra',
    'Aligarh',
    'Bareilly',
    'Bijnor',
    'Gautam Buddha Nagar',
    'Ghaziabad',
    'Kanpur Nagar',
    'Lucknow',
    'Meerut',
    'Moradabad',
    'Muzaffarnagar',
    'Prayagraj',
    'Saharanpur',
    'Varanasi',
  ],
  Delhi: ['Central Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'South Delhi', 'West Delhi'],
  Haryana: ['Ambala', 'Faridabad', 'Gurugram', 'Karnal', 'Panchkula', 'Panipat', 'Yamunanagar'],
  'Himachal Pradesh': ['Kangra', 'Kullu', 'Mandi', 'Shimla', 'Sirmaur', 'Solan'],
  Punjab: ['Amritsar', 'Jalandhar', 'Ludhiana', 'Patiala', 'Sahibzada Ajit Singh Nagar'],
  Chandigarh: ['Chandigarh'],
  Rajasthan: ['Ajmer', 'Jaipur', 'Jodhpur', 'Udaipur'],
  Maharashtra: ['Mumbai', 'Nagpur', 'Pune'],
  Karnataka: ['Bengaluru Urban', 'Mysuru'],
  'Tamil Nadu': ['Chennai', 'Coimbatore'],
  'West Bengal': ['Kolkata'],
  Telangana: ['Hyderabad'],
  Gujarat: ['Ahmedabad', 'Surat'],
  Bihar: ['Patna'],
  'Madhya Pradesh': ['Bhopal', 'Indore'],
};

// [pincode, district, state]
const PINCODES: Array<[string, string, string]> = [
  // Dehradun & SRHU / Jolly Grant / Doiwala / Rishikesh
  ['248001', 'Dehradun', 'Uttarakhand'],
  ['248002', 'Dehradun', 'Uttarakhand'],
  ['248003', 'Dehradun', 'Uttarakhand'],
  ['248004', 'Dehradun', 'Uttarakhand'],
  ['248005', 'Dehradun', 'Uttarakhand'],
  ['248006', 'Dehradun', 'Uttarakhand'],
  ['248007', 'Dehradun', 'Uttarakhand'],
  ['248008', 'Dehradun', 'Uttarakhand'],
  ['248009', 'Dehradun', 'Uttarakhand'],
  ['248010', 'Dehradun', 'Uttarakhand'],
  ['248011', 'Dehradun', 'Uttarakhand'],
  ['248012', 'Dehradun', 'Uttarakhand'],
  ['248013', 'Dehradun', 'Uttarakhand'],
  ['248014', 'Dehradun', 'Uttarakhand'],
  ['248015', 'Dehradun', 'Uttarakhand'],
  ['248121', 'Dehradun', 'Uttarakhand'],
  ['248140', 'Dehradun', 'Uttarakhand'],
  ['248141', 'Dehradun', 'Uttarakhand'],
  ['248142', 'Dehradun', 'Uttarakhand'],
  ['248145', 'Dehradun', 'Uttarakhand'],
  ['248161', 'Dehradun', 'Uttarakhand'],
  ['248171', 'Dehradun', 'Uttarakhand'],
  ['248197', 'Dehradun', 'Uttarakhand'],
  ['248198', 'Dehradun', 'Uttarakhand'],
  ['249201', 'Dehradun', 'Uttarakhand'],
  ['249202', 'Dehradun', 'Uttarakhand'],
  ['249203', 'Dehradun', 'Uttarakhand'],
  ['249204', 'Dehradun', 'Uttarakhand'],
  ['248123', 'Dehradun', 'Uttarakhand'],
  // Haridwar & Roorkee
  ['249401', 'Haridwar', 'Uttarakhand'],
  ['249402', 'Haridwar', 'Uttarakhand'],
  ['249403', 'Haridwar', 'Uttarakhand'],
  ['249404', 'Haridwar', 'Uttarakhand'],
  ['249407', 'Haridwar', 'Uttarakhand'],
  ['249408', 'Haridwar', 'Uttarakhand'],
  ['247667', 'Haridwar', 'Uttarakhand'],
  ['247666', 'Haridwar', 'Uttarakhand'],
  // Other Uttarakhand districts
  ['249001', 'Tehri Garhwal', 'Uttarakhand'],
  ['249121', 'Tehri Garhwal', 'Uttarakhand'],
  ['249131', 'Tehri Garhwal', 'Uttarakhand'],
  ['249132', 'Tehri Garhwal', 'Uttarakhand'],
  ['249141', 'Tehri Garhwal', 'Uttarakhand'],
  ['246001', 'Pauri Garhwal', 'Uttarakhand'],
  ['246149', 'Pauri Garhwal', 'Uttarakhand'],
  ['246174', 'Pauri Garhwal', 'Uttarakhand'],
  ['246401', 'Chamoli', 'Uttarakhand'],
  ['246424', 'Chamoli', 'Uttarakhand'],
  ['246171', 'Rudraprayag', 'Uttarakhand'],
  ['249193', 'Uttarkashi', 'Uttarakhand'],
  ['263001', 'Nainital', 'Uttarakhand'],
  ['263002', 'Nainital', 'Uttarakhand'],
  ['263139', 'Nainital', 'Uttarakhand'],
  ['263126', 'Nainital', 'Uttarakhand'],
  ['263601', 'Almora', 'Uttarakhand'],
  ['262501', 'Pithoragarh', 'Uttarakhand'],
  ['263642', 'Bageshwar', 'Uttarakhand'],
  ['262523', 'Champawat', 'Uttarakhand'],
  ['263153', 'Udham Singh Nagar', 'Uttarakhand'],
  ['244713', 'Udham Singh Nagar', 'Uttarakhand'],
  // Major nearby & metro cities
  ['247001', 'Saharanpur', 'Uttar Pradesh'],
  ['251001', 'Muzaffarnagar', 'Uttar Pradesh'],
  ['250001', 'Meerut', 'Uttar Pradesh'],
  ['246701', 'Bijnor', 'Uttar Pradesh'],
  ['244001', 'Moradabad', 'Uttar Pradesh'],
  ['243001', 'Bareilly', 'Uttar Pradesh'],
  ['201001', 'Ghaziabad', 'Uttar Pradesh'],
  ['201301', 'Gautam Buddha Nagar', 'Uttar Pradesh'],
  ['226001', 'Lucknow', 'Uttar Pradesh'],
  ['208001', 'Kanpur Nagar', 'Uttar Pradesh'],
  ['221001', 'Varanasi', 'Uttar Pradesh'],
  ['211001', 'Prayagraj', 'Uttar Pradesh'],
  ['282001', 'Agra', 'Uttar Pradesh'],
  ['110001', 'New Delhi', 'Delhi'],
  ['110002', 'Central Delhi', 'Delhi'],
  ['110017', 'South Delhi', 'Delhi'],
  ['160001', 'Chandigarh', 'Chandigarh'],
  ['122001', 'Gurugram', 'Haryana'],
  ['121001', 'Faridabad', 'Haryana'],
  ['134109', 'Panchkula', 'Haryana'],
  ['133001', 'Ambala', 'Haryana'],
  ['135001', 'Yamunanagar', 'Haryana'],
  ['171001', 'Shimla', 'Himachal Pradesh'],
  ['173001', 'Sirmaur', 'Himachal Pradesh'],
  ['173212', 'Solan', 'Himachal Pradesh'],
  ['147001', 'Patiala', 'Punjab'],
  ['141001', 'Ludhiana', 'Punjab'],
  ['160055', 'Sahibzada Ajit Singh Nagar', 'Punjab'],
  ['302001', 'Jaipur', 'Rajasthan'],
  ['400001', 'Mumbai', 'Maharashtra'],
  ['411001', 'Pune', 'Maharashtra'],
  ['560001', 'Bengaluru Urban', 'Karnataka'],
  ['600001', 'Chennai', 'Tamil Nadu'],
  ['700001', 'Kolkata', 'West Bengal'],
  ['500001', 'Hyderabad', 'Telangana'],
  ['380001', 'Ahmedabad', 'Gujarat'],
  ['800001', 'Patna', 'Bihar'],
  ['462001', 'Bhopal', 'Madhya Pradesh'],
  ['452001', 'Indore', 'Madhya Pradesh'],
];

async function main() {
  const stateMap = new Map<string, number>();
  for (const name of INDIAN_STATES) {
    const row = await prisma.stateMaster.upsert({
      where: { state_name: name },
      update: {},
      create: { state_name: name, is_active: true },
    });
    stateMap.set(name, row.state_id);
  }

  const districtMap = new Map<string, number>();
  for (const [stateName, districts] of Object.entries(DISTRICTS_BY_STATE)) {
    const stateId = stateMap.get(stateName);
    if (!stateId) continue;
    for (const dName of districts) {
      const row = await prisma.districtMaster.upsert({
        where: { state_id_district_name: { state_id: stateId, district_name: dName } },
        update: {},
        create: { state_id: stateId, district_name: dName, is_active: true },
      });
      districtMap.set(`${stateName}::${dName}`, row.district_id);
    }
  }

  let pincodeCount = 0;
  for (const [pin, dName, sName] of PINCODES) {
    const stateId = stateMap.get(sName);
    const districtId = districtMap.get(`${sName}::${dName}`);
    if (!stateId || !districtId) continue;
    await prisma.pincodeMaster.upsert({
      where: { pincode: pin },
      update: {},
      create: { pincode: pin, district_id: districtId, state_id: stateId, is_active: true },
    });
    pincodeCount++;
  }

  console.log(`Seeded ${stateMap.size} states, ${districtMap.size} districts, ${pincodeCount} pincodes.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
