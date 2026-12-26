export default function UpiMark({ size = 48 }: { size?: number }) {
  return (
    <img
      src="/images/payments/upi-logo.svg"
      alt="UPI"
      width={size}
      height={size}
      className="shrink-0 rounded-xl bg-white"
    />
  );
}
