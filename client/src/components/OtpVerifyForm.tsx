import { useEffect, useState } from 'react';

type Props = {
  email: string;
  loading: boolean;
  error: string;
  info?: string;
  onVerify: (otp: string) => Promise<void>;
  onResend: () => Promise<void>;
  onBack: () => void;
};

export default function OtpVerifyForm({ email, loading, error, info, onVerify, onResend, onBack }: Props) {
  const [otp, setOtp] = useState('');
  const [resending, setResending] = useState(false);
  const [spamOpen, setSpamOpen] = useState(true);

  useEffect(() => {
    if (!spamOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSpamOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [spamOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onVerify(otp.trim());
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await onResend();
      setSpamOpen(true);
    } finally {
      setResending(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-[#6b6b6b] text-center">
          Enter the 6-digit code sent to <span className="text-[#111] font-semibold">{email}</span>
        </p>
        <p className="text-xs text-center text-[#6b6b6b]">
          Email inbox mein na dikhe to Spam folder check karein.
        </p>
        <div>
          <label className="text-xs font-bold uppercase tracking-[0.14em] block mb-2">OTP</label>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="field text-center text-2xl tracking-[0.4em] font-semibold"
            placeholder="••••••"
            autoFocus
          />
        </div>
        {info && <p className="text-sm text-[#2d6a4f]">{info}</p>}
        {error && <p className="text-sm text-[#c8102e]">{error}</p>}
        <button type="submit" disabled={loading || otp.length !== 6} className="btn-primary w-full">
          {loading ? 'Verifying…' : 'Verify OTP'}
        </button>
        <div className="flex items-center justify-between gap-3 text-sm">
          <button type="button" onClick={onBack} className="text-[#6b6b6b] hover:text-[#111] underline underline-offset-2">
            Back
          </button>
          <button
            type="button"
            disabled={resending || loading}
            onClick={handleResend}
            className="text-[#111] font-semibold underline underline-offset-2 disabled:opacity-50"
          >
            {resending ? 'Sending…' : 'Resend OTP'}
          </button>
        </div>
      </form>

      {spamOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center px-4"
          onClick={() => setSpamOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="otp-spam-title"
            className="w-full max-w-sm bg-white border border-[#e8e8e8] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#c8102e] font-semibold">OTP sent</p>
            <h2 id="otp-spam-title" className="font-display text-2xl font-bold mt-2 text-[#111]">
              Check your email
            </h2>
            <p className="text-sm text-[#444] mt-3 leading-relaxed">
              OTP <span className="font-semibold text-[#111]">{email}</span> par bhej diya gaya hai.
            </p>
            <p className="text-sm text-[#444] mt-2 leading-relaxed">
              Agar email receive nahi hua, to <span className="font-semibold text-[#111]">Spam</span> folder check karein.
            </p>
            <button
              type="button"
              autoFocus
              onClick={() => setSpamOpen(false)}
              className="btn-primary w-full mt-6"
            >
              Theek hai
            </button>
          </div>
        </div>
      )}
    </>
  );
}
