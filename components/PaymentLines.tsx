import { rupees } from "@/lib/listing";

type Props = {
  room: number; // room price (what the host gets)
  total?: number | null;
  fee?: number | null;
  status?: string | null; // created | paid | refund_pending | refunded | refund_failed
  mode?: string | null; // razorpay | demo
  refundAmount?: number | null;
  refundNote?: string | null;
};

// Price + payment + refund lines for the booking and stay status pages
export default function PaymentLines({ room, total, fee, status, mode, refundAmount, refundNote }: Props) {
  // Bookings made before online payments existed
  if (!status || total == null) {
    return (
      <div className="flex justify-between border-t border-line pt-3 mt-3">
        <span className="font-semibold">Pay at property</span>
        <span className="font-semibold text-clay">{rupees(room)}</span>
      </div>
    );
  }

  return (
    <div className="border-t border-line pt-3 mt-3 space-y-2">
      <div className="flex justify-between">
        <span className="text-muted">Room</span>
        <span>{rupees(room)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted">Booking fee</span>
        <span>{rupees(fee ?? 0)}</span>
      </div>
      <div className="flex justify-between font-semibold">
        <span>{status === "created" ? "To pay" : "Paid online"}</span>
        <span className="text-clay">{rupees(total)}</span>
      </div>
      {status === "refund_pending" && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm">
          ↩️ Refund of <b>{rupees(refundAmount ?? 0)}</b> is on its way. It reaches your account in 5–7 working days.
        </p>
      )}
      {status === "refunded" && (
        <p className="rounded-xl bg-green-50 px-3 py-2 text-sm">
          ✅ Refunded <b>{rupees(refundAmount ?? 0)}</b>
          {refundNote ? ` · ${refundNote}` : ""}. Banks take 5–7 working days to show it.
        </p>
      )}
      {status === "refund_failed" && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm">
          We couldn&apos;t process your refund automatically. Our team will sort it out and contact you.
        </p>
      )}
      {mode === "demo" && <p className="text-xs text-muted">Demo payment: no real money was taken.</p>}
    </div>
  );
}
