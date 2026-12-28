const base = { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const SearchIcon = (p) => <svg {...base} {...p}><circle cx="10.5" cy="10.5" r="7.5" /><path d="m21 21-5.2-5.2" /></svg>;
export const UserIcon = (p) => <svg {...base} {...p}><circle cx="12" cy="7" r="3.6" /><path d="M4.5 21v-1.5a5.5 5.5 0 0 1 5.5-5.5h4a5.5 5.5 0 0 1 5.5 5.5V21" /></svg>;
export const HeartIcon = ({ filled, ...p }) => (
  <svg {...base} {...p} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 20.3s-8-4.9-9.3-10A4.9 4.9 0 0 1 12 6.7a4.9 4.9 0 0 1 9.3 3.6c-1.3 5.1-9.3 10-9.3 10z" />
  </svg>
);
export const BagIcon = (p) => <svg {...base} {...p}><path d="M5.5 7.5h13l-.8 13.5H6.3L5.5 7.5z" /><path d="M9 10V5.5a3 3 0 0 1 6 0V10" /></svg>;
export const MenuIcon = (p) => <svg {...base} {...p}><path d="M4 6.5h16M4 12h16M4 17.5h16" /></svg>;
export const CloseIcon = (p) => <svg {...base} {...p}><path d="M6 6l12 12M18 6 6 18" /></svg>;
export const ChevronLeft = (p) => <svg {...base} {...p}><path d="m14.5 18-6-6 6-6" /></svg>;
export const ChevronRight = (p) => <svg {...base} {...p}><path d="m9.5 18 6-6-6-6" /></svg>;
export const ChevronDown = (p) => <svg {...base} {...p}><path d="m6 9 6 6 6-6" /></svg>;
export const PlusIcon = (p) => <svg {...base} {...p}><path d="M12 4.5v15M4.5 12h15" /></svg>;
export const MinusIcon = (p) => <svg {...base} {...p}><path d="M5 12h14" /></svg>;
export const TruckIcon = (p) => <svg {...base} {...p}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></svg>;
export const ReturnIcon = (p) => <svg {...base} {...p}><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>;
export const CashIcon = (p) => <svg {...base} {...p}><rect x="2" y="6" width="20" height="12" rx="1" /><circle cx="12" cy="12" r="3" /></svg>;
export const FilterIcon = (p) => <svg {...base} {...p}><path d="M4 6h16M7 12h10M10 18h4" /></svg>;
export const TrashIcon = (p) => <svg {...base} {...p}><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3" /></svg>;
export const CheckIcon = (p) => <svg {...base} {...p}><path d="m5 12 5 5L20 7" /></svg>;
export const PinIcon = (p) => <svg {...base} {...p}><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
export const BoxIcon = (p) => <svg {...base} {...p}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9M8 5.3l8 4.5" /></svg>;
export const RefreshIcon = (p) => <svg {...base} {...p}><path d="M20 12a8 8 0 1 1-2.3-5.7" /><path d="M20 4v4.5h-4.5" /></svg>;
export const GiftIcon = (p) => <svg {...base} {...p}><rect x="3.5" y="8" width="17" height="4" /><path d="M5 12v9h14v-9M12 8v13M12 8S10.5 3.5 8 4.5 9 8 12 8zM12 8s1.5-4.5 4-3.5S15 8 12 8z" /></svg>;
export const StoreIcon = (p) => <svg {...base} {...p}><path d="M4 9.5V20h16V9.5" /><path d="M3 9.5 4.5 4h15L21 9.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" /><path d="M9.5 20v-5h5v5" /></svg>;
export const StarIcon = (p) => <svg {...base} {...p}><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5z" /></svg>;
export const SparkIcon = (p) => <svg {...base} {...p}><circle cx="9" cy="15" r="5" /><circle cx="15.5" cy="8.5" r="4.5" /><path d="M15.5 6.5v4M13.5 8.5h4" /></svg>;
export const ArrowUp = (p) => <svg {...base} {...p} strokeWidth={2.2}><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></svg>;
export const InstaIcon = (p) => <svg {...base} {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" /></svg>;
export const FbIcon = (p) => <svg {...base} {...p}><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" /></svg>;
export const YtIcon = (p) => <svg {...base} {...p}><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3z" fill="currentColor" /></svg>;

/** Line illustration for the empty bag page. */
export const EmptyBagArt = () => (
  <svg width="100" height="100" viewBox="0 0 100 100" fill="none" stroke="#111" strokeWidth="1.4" strokeLinejoin="round">
    <path d="M30 38 52 18l25 30-22 22z" /><path d="M30 38l2 10 23 22" /><path d="M52 18l-3 9 28 21" />
    <path d="M58 64c4 6 12 6 12 0s-5-7-8-4" /><circle cx="58" cy="64" r="1.2" fill="#111" /><circle cx="49" cy="58" r="1.2" fill="#111" />
  </svg>
);

/** Line illustration for the empty wishlist page. */
export const EmptyWishlistArt = () => (
  <svg width="80" height="100" viewBox="0 0 80 100" fill="none" stroke="#111" strokeWidth="1.4" strokeLinejoin="round">
    <path d="M14 6h52v88l-8-4-8 4-8-4-8 4-8-4-8 4z" /><path d="M14 6c-4 0-6 3-6 6h6" />
    <path d="M40 38s-12-7-12-14a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 7-12 14-12 14z" /><path d="m36 23 8 8M44 23l-8 8" />
    <path d="M24 52h4M32 52h24M24 62h4M32 62h24M24 72h4M32 72h24" />
  </svg>
);
export const BrushIcon = (p) => <svg {...base} {...p}><path d="M14.5 4.5 19.5 9.5 11 18l-5-5 8.5-8.5z" /><path d="M6 13c-2 0-3 1.5-3 3.5S2 20 2 20s3.5.5 5.5-1S9 15.5 8.5 15" /><path d="m13 6 5 5" /></svg>;
export const TshirtIcon = (p) => <svg {...base} {...p}><path d="M8.5 3.5 4 5.5 2 10l3.5 1.5V20.5h13V11.5L22 10l-2-4.5-4.5-2a3.5 3.5 0 0 1-7 0z" /></svg>;
