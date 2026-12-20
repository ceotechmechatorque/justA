import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api, img } from '../api.js';
import { BRAND } from '../config.js';
import { useBanners, useShop } from '../store.jsx';
import { ChevronRight } from '../icons.jsx';

const maskEmail = (e) => {
  const [user, domain] = e.split('@');
  if (!domain) return e;
  const shown = user.length <= 2 ? user[0] : `${user[0]}${'•'.repeat(Math.min(user.length - 2, 6))}${user.at(-1)}`;
  return `${shown}@${domain}`;
};

function loadHint() {
  try { return JSON.parse(localStorage.getItem('login_hint')) || {}; } catch { return {}; }
}

export default function Login() {
  const { login, customer } = useShop();
  const [params] = useSearchParams();
  const next = params.get('next') || '/account';
  const navigate = useNavigate();
  const art = useBanners('login')[0];

  const hint = loadHint();
  const [step, setStep] = useState('details');
  const [email, setEmail] = useState(hint.email || '');
  const [phone, setPhone] = useState(hint.phone || '');
  const [length, setLength] = useState(6);
  const [digits, setDigits] = useState(Array(6).fill(''));
  const [timer, setTimer] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const boxes = useRef([]);

  useEffect(() => {
    if (timer <= 0) return;
    const t = setTimeout(() => setTimer(timer - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  if (customer && step === 'details') return <Navigate to={next} replace />;

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const validPhone = /^[6-9]\d{9}$/.test(phone);

  const send = async () => {
    setError(''); setBusy(true);
    try {
      const r = await api.sendOtp(email.trim(), phone);
      localStorage.setItem('login_hint', JSON.stringify({ email: email.trim(), phone }));
      setDevOtp(r.dev_otp || '');
      setTimer(r.resend_in || 30);
      setLength(r.length || 6);
      setDigits(Array(r.length || 6).fill(''));
      setStep('otp');
      setTimeout(() => boxes.current[0]?.focus(), 50);
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const verify = async (code) => {
    setError(''); setBusy(true);
    try {
      const r = await api.verifyOtp(email.trim(), code);
      login(r.token);
      navigate(r.customer.name ? next : `/account/profile?welcome=1&next=${encodeURIComponent(next)}`, { replace: true });
    } catch (e) {
      setError(e.message);
      setDigits(Array(length).fill(''));
      setBusy(false);
      setTimeout(() => boxes.current[0]?.focus(), 30);
    }
  };

  const setDigit = (k, v) => {
    const clean = v.replace(/\D/g, '');
    if (clean.length > 1) { // pasted the whole code
      const all = clean.slice(0, length).split('');
      const nextDigits = Array.from({ length }, (_, x) => all[x] || '');
      setDigits(nextDigits);
      if (all.length === length) verify(all.join(''));
      else boxes.current[all.length]?.focus();
      return;
    }
    const nextDigits = digits.map((d, x) => (x === k ? clean : d));
    setDigits(nextDigits);
    if (clean && k < length - 1) boxes.current[k + 1]?.focus();
    if (nextDigits.every(Boolean)) verify(nextDigits.join(''));
  };

  const title = art?.title || 'WEAR WHAT’S NEXT';
  const words = title.split(' ');
  const lastWord = words.pop();

  return (
    <div className="login-page">
      <div className="login-art">
        {art && <img src={img(art.image_url)} alt="" />}
        <div className="login-art-text">{words.join(' ')} <em>{lastWord}</em></div>
      </div>
      <div className="login-side">
        <div className="login-card">
          <Link to="/" className="logo logo-white">{BRAND.name}</Link>

          {step === 'details' ? (
            <form onSubmit={(e) => { e.preventDefault(); send(); }}>
              <label className="login-label">ENTER EMAIL ADDRESS</label>
              <div className="phone-row">
                <input type="email" autoComplete="email" autoFocus={!hint.email} placeholder="you@example.com" value={email}
                  onChange={(e) => setEmail(e.target.value)} />
              </div>
              <label className="login-label second">ENTER MOBILE NUMBER</label>
              <div className="phone-row">
                <span>+91</span>
                <input inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="99999 99999" value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
              </div>
              {error && <div className="login-error">{error}</div>}
              <button className="login-btn" disabled={busy || !validEmail || !validPhone}>
                {busy ? 'SENDING…' : 'SEND OTP'} <ChevronRight width={18} height={18} />
              </button>
              <p className="login-terms">
                We'll email you a one-time code. By continuing, you agree to {BRAND.name}’s <Link to="/help">Terms &amp; Conditions</Link> and <Link to="/help">Privacy Policy</Link>
              </p>
            </form>
          ) : (
            <div className="otp-step">
              <p className="otp-sent">A verification code was sent to</p>
              <p className="otp-phone otp-email">{maskEmail(email.trim())}</p>
              <p className="otp-label">ENTER {length}-DIGIT OTP</p>
              <div className="otp-boxes">
                {digits.map((d, k) => (
                  <input key={k} ref={(el) => { boxes.current[k] = el; }} inputMode="numeric" autoComplete={k === 0 ? 'one-time-code' : 'off'}
                    maxLength={length} value={d} className={d ? 'filled' : ''} disabled={busy}
                    onChange={(e) => setDigit(k, e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Backspace' && !digits[k] && k > 0) boxes.current[k - 1]?.focus(); }} />
                ))}
              </div>
              <p className="otp-hint">Can't find it? Check your spam or promotions folder.</p>
              {devOtp && <div className="dev-otp">Test mode: your code is <b>{devOtp}</b></div>}
              {error && <div className="login-error">{error}</div>}
              <div className="resend">
                <span>Did not receive code?</span>
                <button disabled={timer > 0 || busy} onClick={send}>
                  Resend OTP{timer > 0 && ` (00:${String(timer).padStart(2, '0')})`}
                </button>
              </div>
              <div className="otp-channels">
                <button className="solid" disabled={timer > 0 || busy} onClick={send}>RESEND EMAIL</button>
                <button disabled={busy} onClick={() => { setStep('details'); setError(''); setDevOtp(''); }}>CHANGE EMAIL</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
