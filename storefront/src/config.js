// ---- Change your brand details here ----
export const BRAND = {
  name: 'JUSTA',
  tagline: 'Fashion for the bold',
  supportEmail: 'support@yourbrand.com',
  supportPhone: '+91 90000 00000',
};

// Amount a customer must spend to unlock membership (shown on the account page).
export const MEMBERSHIP_THRESHOLD = 5000;

// Shown on the /stores page and the floating "Stores" button.
export const STORES = [
  { city: 'Hyderabad', name: 'Inorbit Mall', address: 'Ground Floor, Inorbit Mall, Madhapur, Hyderabad 500081', hours: '11:00 AM – 10:00 PM', phone: '+91 90000 00001' },
  { city: 'Bengaluru', name: 'Brigade Road', address: '42, Brigade Road, Ashok Nagar, Bengaluru 560025', hours: '11:00 AM – 10:00 PM', phone: '+91 90000 00002' },
  { city: 'Mumbai', name: 'Linking Road', address: '18, Linking Road, Bandra West, Mumbai 400050', hours: '11:00 AM – 10:30 PM', phone: '+91 90000 00003' },
  { city: 'Delhi', name: 'Connaught Place', address: 'N-12, Connaught Place, New Delhi 110001', hours: '11:00 AM – 9:30 PM', phone: '+91 90000 00004' },
];

// Where the API lives. Empty = same origin (Vite dev proxy forwards /api and /uploads).
export const API_URL = import.meta.env.VITE_API_URL || '';
