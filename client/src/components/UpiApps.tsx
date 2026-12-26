const APPS = [
  { src: '/images/payments/gpay.svg', alt: 'GPay', className: 'h-7 w-auto' },
  { src: '/images/payments/phonepe.svg', alt: 'PhonePe', className: 'h-6 w-auto' },
  { src: '/images/payments/paytm.svg', alt: 'Paytm', className: 'h-5 w-auto' },
] as const;

export default function UpiApps({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex items-center ${compact ? 'gap-1.5' : 'gap-2'}`}>
      {APPS.map((app) => (
        <span
          key={app.alt}
          className={`inline-flex items-center justify-center rounded-lg border border-[#ece7df] bg-white ${
            compact ? 'h-8 px-1.5' : 'h-10 px-2.5'
          }`}
        >
          <img src={app.src} alt={app.alt} className={compact ? 'h-5 w-auto' : app.className} />
        </span>
      ))}
    </div>
  );
}
