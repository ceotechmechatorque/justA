import { useRef, useState } from 'react';
import { api, img } from './api.js';

/** Upload + reorder + remove images. `value` is an array of URLs. */
export function ImageUploader({ value, onChange, multiple = true }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);

  const upload = async (files) => {
    if (!files?.length) return;
    setBusy(true); setError('');
    try {
      const { urls } = await api.upload(multiple ? files : [files[0]]);
      onChange(multiple ? [...value, ...urls] : urls.slice(0, 1));
    } catch (e) { setError(e.message); }
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  const move = (i, d) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };

  return (
    <div>
      <div className="thumbs">
        {value.map((u, i) => (
          <div key={u + i} className="thumb">
            <img src={img(u)} alt="" />
            {i === 0 && multiple && <span className="cover">Cover</span>}
            <div className="thumb-actions">
              {multiple && <button type="button" disabled={i === 0} onClick={() => move(i, -1)} title="Move left">←</button>}
              {multiple && <button type="button" disabled={i === value.length - 1} onClick={() => move(i, 1)} title="Move right">→</button>}
              <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} title="Remove">✕</button>
            </div>
          </div>
        ))}
        {(multiple || value.length === 0) && (
          <div
            className={`dropzone ${drag ? 'drag' : ''}`}
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
          >
            {busy ? 'Uploading…' : <><b>+ Add photo{multiple ? 's' : ''}</b><span>Click or drop images</span></>}
          </div>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" multiple={multiple} hidden onChange={(e) => upload(e.target.files)} />
      {error && <div className="alert">{error}</div>}
    </div>
  );
}

export function StatusPill({ status }) {
  return <span className={`pill pill-${status.toLowerCase()}`}>{status}</span>;
}
