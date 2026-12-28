// DTF export settings (match them to your printer / RIP software) and T-shirt studio print charges.
import { useEffect, useState } from 'react';
import { api, SURFACE_LABELS } from '../api.js';

const FORMAT_HELP = {
  png: 'PNG · transparent, lossless. Accepted by almost every DTF RIP.',
  tiff: 'TIFF · transparent, LZW. Use if your RIP prefers TIFF (also needed for CMYK).',
  pdf: 'PDF · exact physical page size with the artwork at the chosen DPI.',
  svg: 'SVG · vector (text as outlines, artwork embedded). For RIPs/editors that take vector files.',
};
const PROFILE_HELP = {
  srgb: 'sRGB (recommended) – what the customer saw on screen; most DTF RIPs expect RGB.',
  p3: 'Display P3 – wider gamut RGB, only if your RIP is set up for it.',
  cmyk: 'CMYK – applies to TIFF files only (PNG/PDF stay RGB). Use only if your RIP needs CMYK input.',
  none: 'No profile embedded.',
};

export default function PrintSettings() {
  const [ps, setPs] = useState(null);
  const [pricing, setPricing] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    api.printSettings().then((r) => setPs(r.settings)).catch((e) => setError(e.message));
    api.customizerSettings().then((r) => setPricing(r.pricing)).catch((e) => setError(e.message));
  }, []);
  if (!ps || !pricing) return error ? <div className="alert">{error}</div> : <p className="muted">Loading…</p>;

  const set = (k, v) => setPs({ ...ps, [k]: v });
  const save = async (e) => {
    e.preventDefault(); setError(''); setMsg('');
    if (!ps.formats.length) { setError('Choose at least one file format'); return; }
    try {
      const [a, b] = await Promise.all([api.savePrintSettings(ps), api.saveCustomizerSettings({ pricing })]);
      setPs(a.settings); setPricing(b.pricing); setMsg('Saved');
    } catch (err) { setError(err.message); }
  };
  const px = (mm) => Math.round((mm / 25.4) * ps.dpi);

  return (
    <form onSubmit={save}>
      <div className="page-head">
        <h1>Print &amp; Studio Settings</h1>
        <div className="row">{msg && <span className="green">✓ {msg}</span>}<button className="btn btn-black">Save settings</button></div>
      </div>
      {error && <div className="alert">{error}</div>}
      <div className="form-grid">
        <div className="col">
          <div className="panel">
            <h3>DTF print files</h3>
            <p className="muted small">Print files are made from the customer&apos;s original artwork and the saved design — never from the 3D preview. Text is rendered as vector outlines. Match these settings to your DTF printer / RIP software.</p>
            <div className="label-text">File formats in downloads and ZIP</div>
            {Object.entries(FORMAT_HELP).map(([f, help]) => (
              <label key={f} className="check">
                <input type="checkbox" checked={ps.formats.includes(f)}
                  onChange={(e) => set('formats', e.target.checked ? [...ps.formats, f] : ps.formats.filter((x) => x !== f))} /> {help}
              </label>
            ))}
            <div className="row3">
              <label>Resolution (DPI)<input type="number" min="72" max="1200" value={ps.dpi} onChange={(e) => set('dpi', Number(e.target.value))} /></label>
              <label>Colour profile
                <select value={ps.color_profile} onChange={(e) => set('color_profile', e.target.value)}>
                  <option value="srgb">sRGB</option><option value="p3">Display P3</option><option value="cmyk">CMYK (TIFF)</option><option value="none">None</option>
                </select>
              </label>
              <label>TIFF compression
                <select value={ps.tiff_compression} onChange={(e) => set('tiff_compression', e.target.value)}>
                  <option value="lzw">LZW (lossless)</option><option value="none">None</option>
                </select>
              </label>
            </div>
            <p className="muted small">{PROFILE_HELP[ps.color_profile]} At {ps.dpi} DPI a 300 × 400 mm front is {px(300)} × {px(400)} px.</p>
          </div>
          <div className="panel">
            <h3>Canvas &amp; placement</h3>
            <label className="check"><input type="radio" name="canvas" checked={ps.canvas === 'print_area'} onChange={() => set('canvas', 'print_area')} />
              Full panel — each file covers the whole front, back or sleeve panel, so the artwork keeps its exact position on the garment (best for alignment on the press).</label>
            <label className="check"><input type="radio" name="canvas" checked={ps.canvas === 'trim'} onChange={() => set('canvas', 'trim')} />
              Trimmed to the artwork (recommended) — smallest file and least film used; the exact placement is shown on the order page and the production preview.</label>
            <div className="row3">
              <label>Transparent margin (mm)<input type="number" min="0" max="50" step="0.5" value={ps.margin_mm} onChange={(e) => set('margin_mm', Number(e.target.value))} /></label>
              <label>Film roll width (mm)<input type="number" min="100" max="2000" value={ps.film_width_mm} onChange={(e) => set('film_width_mm', Number(e.target.value))} /></label>
              <label className="check mirror-check"><input type="checkbox" checked={ps.mirror} onChange={(e) => set('mirror', e.target.checked)} /> Mirror horizontally</label>
            </div>
            <p className="muted small">Most DTF workflows print un-mirrored (the film is flipped onto the garment); turn on mirroring only if your RIP requires it.</p>
            <label className="check"><input type="checkbox" checked={ps.include_sheet} onChange={(e) => set('include_sheet', e.target.checked)} /> Add the production preview sheet (with print dimensions) to ZIP downloads</label>
            <label className="check"><input type="checkbox" checked={ps.include_originals} onChange={(e) => set('include_originals', e.target.checked)} /> Add the customer&apos;s original uploaded artwork to ZIP downloads</label>
          </div>
        </div>
        <div className="col">
          <div className="panel">
            <h3>Customization charges</h3>
            <p className="muted small">Added to the T-shirt price for each printed surface. Changes apply to new bag items; orders already placed keep their price.</p>
            {Object.keys(SURFACE_LABELS).map((s) => (
              <label key={s}>{SURFACE_LABELS[s]} print (₹)
                <input type="number" min="0" value={pricing[s]} onChange={(e) => setPricing({ ...pricing, [s]: Number(e.target.value) })} />
              </label>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
