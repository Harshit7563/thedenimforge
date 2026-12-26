export default function UpiMark({
  height = 32,
  className = '',
}: {
  height?: number;
  className?: string;
}) {
  return (
    <img
      src="/images/payments/upi-logo.svg"
      alt="UPI"
      height={height}
      className={`shrink-0 w-auto ${className}`}
      style={{ height }}
    />
  );
}
