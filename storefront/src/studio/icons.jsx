// Line icons for the T-shirt studio toolbars (same 1.5px stroke style as the storefront icons).
const Svg = ({ children, width = 20, height = 20, ...p }) => (
  <svg viewBox="0 0 24 24" width={width} height={height} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" {...p}>{children}</svg>
);
export const Tee = (p) => <Svg {...p}><path d="M8 3L4 6l2 3 2-1v13h8V8l2 1 2-3-4-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z" /><path d="M10.5 13.5l1.5-1 1.5 1-.5 1.8h-2z" /></Svg>;
export const Wand = (p) => <Svg {...p}><path d="M4 20L15 9" /><path d="M13 7l4 4" /><path d="M18 3v3M16.5 4.5h3M20 9v2M19 10h2M10 3v2M9 4h2" /></Svg>;
export const Back = (p) => <Svg {...p}><path d="M15 5l-7 7 7 7" /></Svg>;
export const Undo = (p) => <Svg {...p}><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 010 12h-3" /></Svg>;
export const Redo = (p) => <Svg {...p}><path d="M15 14l5-5-5-5" /><path d="M20 9H10a6 6 0 000 12h3" /></Svg>;
export const Reset = (p) => <Svg {...p}><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5" /></Svg>;
export const Eye = (p) => <Svg {...p}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;
export const Save = (p) => <Svg {...p}><path d="M5 3h11l5 5v11a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" /><path d="M7 3v6h9V3M7 21v-7h10v7" /></Svg>;
export const Text = (p) => <Svg {...p}><path d="M4 6V4h16v2M9 20h6M12 4v16" /></Svg>;
export const Sticker = (p) => <Svg {...p}><path d="M21 12a9 9 0 11-9-9h4l5 5v4z" /><path d="M16 3v4a1 1 0 001 1h4" /><path d="M8.5 14.5s1.3 1.5 3.5 1.5 3.5-1.5 3.5-1.5M9 10h.01M15 10h.01" /></Svg>;
export const Upload = (p) => <Svg {...p}><path d="M12 15V3M7 8l5-5 5 5" /><path d="M20 15v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4" /></Svg>;
export const Layers = (p) => <Svg {...p}><path d="M12 2l10 6-10 6L2 8l10-6z" /><path d="M2 16l10 6 10-6M2 12l10 6 10-6" /></Svg>;
export const Trash = (p) => <Svg width={16} height={16} {...p}><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></Svg>;
export const Up = (p) => <Svg width={16} height={16} {...p}><path d="M6 15l6-6 6 6" /></Svg>;
export const Down = (p) => <Svg width={16} height={16} {...p}><path d="M6 9l6 6 6-6" /></Svg>;
export const Plus = (p) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const Minus = (p) => <Svg {...p}><path d="M5 12h14" /></Svg>;
export const Rotate = (p) => <Svg {...p}><path d="M21 12a9 9 0 11-3-6.7" /><path d="M21 3v6h-6" /></Svg>;
export const Flip = (p) => <Svg width={16} height={16} {...p}><path d="M12 3v18M8 7L3 12l5 5V7zM16 7l5 5-5 5V7z" /></Svg>;
export const CenterH = (p) => <Svg width={16} height={16} {...p}><path d="M12 2v20M6 8h12v8H6z" /></Svg>;
export const Copy = (p) => <Svg width={16} height={16} {...p}><rect x="9" y="9" width="12" height="12" rx="1" /><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1" /></Svg>;
export const Align = ({ a, ...p }) => (
  <Svg width={16} height={16} {...p}>
    {a === 'left' && <path d="M3 6h18M3 10h12M3 14h18M3 18h12" />}
    {a === 'center' && <path d="M3 6h18M6 10h12M3 14h18M6 18h12" />}
    {a === 'right' && <path d="M3 6h18M9 10h12M3 14h18M9 18h12" />}
  </Svg>
);
export const Fit = (p) => <Svg {...p}><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></Svg>;
export const Cube = (p) => <Svg {...p}><path d="M12 2l9 5v10l-9 5-9-5V7l9-5z" /><path d="M3 7l9 5 9-5M12 12v10" /></Svg>;
export const Expand = (p) => <Svg width={16} height={16} {...p}><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" /></Svg>;
export const Close = (p) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
