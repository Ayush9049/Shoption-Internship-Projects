import { CompanyRegistration } from '@/types/registration';

export const INITIAL_MOCK_REGISTRATIONS: CompanyRegistration[] = [];

// Generates dynamic fresh simulated signups for polling test/live demo
export function generateRandomRegistration(): CompanyRegistration {
  const sampleCompanies = [
    { name: 'Starlight BioLabs', ind: 'Healthcare', size: '50–100 employees', prefix: 'starlightbiolabs.com' },
    { name: 'Quantum Robotics', ind: 'Manufacturing', size: '100–500 employees', prefix: 'quantumrobotics.ai' },
    { name: 'BlueHorizon Logistics', ind: 'Transportation', size: '500+ employees', prefix: 'bluehorizonlog.in' },
    { name: 'UrbanSpire Realtors', ind: 'Real Estate', size: '11–50 employees', prefix: 'urbanspire.co' },
    { name: 'CyberShield InfoSec', ind: 'Information Technology', size: '100–500 employees', prefix: 'cybershield.security' },
  ];

  const firstNames = ['Aarav', 'Neha', 'Rohan', 'Tanvi', 'Kabir', 'Aditi', 'Vikram'];
  const lastNames = ['Kapoor', 'Nair', 'Verma', 'Patel', 'Joshi', 'Chawla', 'Gupta'];
  const titles = ['Head of Sales', 'VP Product', 'Chief Commercial Officer', 'Director of Operations', 'General Manager'];

  const company = sampleCompanies[Math.floor(Math.random() * sampleCompanies.length)];
  const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
  const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
  const title = titles[Math.floor(Math.random() * titles.length)];

  const timestamp = Date.now();
  const randomHex = Math.random().toString(36).substring(2, 7);
  const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${company.prefix}`;
  const phone = `+91 ${Math.floor(9000000000 + Math.random() * 999999999)}`;
  const gstinState = Math.floor(10 + Math.random() * 26);
  const gstin = `${gstinState}AAAC${Math.floor(1000 + Math.random() * 9000)}F1Z${Math.floor(1 + Math.random() * 9)}`;
  const regNo = `U${Math.floor(10000 + Math.random() * 90000)}MH${2024}PTC${Math.floor(100000 + Math.random() * 900000)}`;

  return {
    id: `reg_${Math.floor(timestamp / 1000)}_${randomHex}`,
    companyName: company.name,
    contactPerson: `${firstName} ${lastName}`,
    jobTitle: title,
    businessEmail: email,
    phone: phone,
    industry: company.ind,
    companyWebsite: `https://${company.prefix}`,
    companySize: company.size,
    gstin: gstin,
    companyRegNo: regNo,
    registeredAt: new Date().toISOString(),
    status: 'New',
    notes: 'Automatically captured via LeadLens live registration webhook.',
    isNewNotification: true,
  };
}
