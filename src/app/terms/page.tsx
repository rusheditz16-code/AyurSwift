import Link from 'next/link';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions, Cancellation & Strict Refund Policy | AyurSwift',
  description:
    'Binding terms of use, medical disclaimer, UPI verification rules, strict cancellation, and unboxing-video refund policy for AyurSwift (Bhavnagar, Gujarat).',
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#F9F6F0] text-[#181B18] py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-[#E6DFD3] shadow-[0_8px_30px_rgba(19,78,58,0.06)] p-6 sm:p-10 space-y-6">
        <div className="flex items-center justify-between border-b border-[#EFEAE0] pb-4">
          <Link href="/" className="inline-flex items-center gap-2 rounded-lg">
            <img
              src="/ayurswift-logo.png"
              alt="AyurSwift"
              width={128}
              height={32}
              className="h-8 w-auto object-contain"
            />
          </Link>
          <Link href="/" className="text-xs font-bold text-[#134E3A] hover:underline">
            ← Back to Store
          </Link>
        </div>

        <header className="space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#B88A44]">
            Effective Date: 15 December 2026 • Bhavnagar, Gujarat, India
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#134E3A]">
            Terms &amp; Conditions and Strict Refund Policy
          </h1>
          <p className="text-xs sm:text-sm text-[#5C5346] leading-relaxed">
            By accessing or placing an order on <strong>AyurSwift</strong> (
            <span className="font-semibold">www.ayurswift.in</span> or the AyurSwift PWA/Android
            App), you agree to be legally bound by these Terms, our Strict Refund &amp; Cancellation
            Policy, and our{' '}
            <Link href="/privacy" className="text-[#134E3A] font-semibold underline">
              Privacy Policy
            </Link>
            . If you do not agree, do not use this platform.
          </p>
        </header>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            1. Eligibility &amp; Store Scope
          </h2>
          <p>
            AyurSwift supplies 100% genuine, factory-sealed Ayurvedic, herbal, personal care, and
            over-the-counter (OTC) wellness products. You must be at least{' '}
            <strong>18 years of age</strong> (or ordering under parental supervision) and legally
            competent to contract under the Indian Contract Act, 1872.
          </p>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            2. Strict Medical &amp; Ayurvedic Disclaimer
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Product descriptions, traditional uses, and dosage notes on AyurSwift are for general
              informational purposes only and do <strong>not</strong> constitute medical advice,
              diagnosis, or emergency treatment.
            </li>
            <li>
              Always read the manufacturer&apos;s label, ingredients, batch number, and expiry date
              before use. Pregnant or nursing women, children, and individuals with chronic
              conditions or allergies must consult a qualified physician/Vaidya prior to use.
            </li>
            <li>
              AyurSwift acts strictly as an authorized retail distributor of sealed branded goods
              and shall not be liable for any allergic reaction, misuse, or self-medication.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            3. Pricing, Prepaid UPI Verification &amp; Anti-Fraud Rules
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              All prices are listed in Indian Rupees (INR ₹) and are inclusive of applicable taxes.
              Orders are confirmed and packed <strong>only after actual UPI payment credit</strong>{' '}
              is verified in AyurSwift&apos;s merchant account.
            </li>
            <li>
              <strong>Zero Tolerance for Fake UTR / Payment Fraud:</strong> Submitting fabricated
              UTR numbers, edited payment screenshots, or fraudulent chargebacks will result in
              immediate order cancellation, permanent blacklisting of the phone number/address, and
              legal reporting under the Information Technology Act, 2000.
            </li>
            <li>
              For Bhavnagar scheduled slots, if UPI payment is not completed before the chosen slot
              starts, the order automatically rolls over to the next available delivery slot.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            4. Strict Cancellation Policy
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Orders may be cancelled <strong>strictly before</strong> the order status moves to{' '}
              <strong>PACKED</strong> or <strong>DISPATCHED</strong>.
            </li>
            <li>
              Once an order is packed or handed over to a local delivery partner (Rapido Parcel /
              city rider) or national courier, <strong>cancellation is strictly not permitted</strong>.
            </li>
            <li>
              Approved pre-packing cancellations of verified prepaid orders are refunded to the
              original UPI source within <strong>3–5 business days</strong>.
            </li>
          </ul>
        </section>

        <section className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#E6DFD3] space-y-2.5 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            5. Strict Return &amp; Refund Policy (Zero-Abuse Protection)
          </h2>
          <p className="font-semibold text-[#181B18]">
            Due to hygiene, safety, and consumable healthcare regulations, AyurSwift enforces a
            strict no-return policy on opened or used items:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Strictly Non-Returnable:</strong> Any Ayurvedic oil, syrup, capsule, tablet,
              churna, soap, shampoo, or cosmetic whose factory seal is broken, opened, partially
              used, or tampered with cannot be returned or refunded.
            </li>
            <li>
              <strong>Eligible Claims Only:</strong> Returns/replacements are considered{' '}
              <strong>only</strong> if you receive a (a) physically damaged/leaking bottle, (b)
              wrong product, (c) missing item, or (d) expired product.
            </li>
            <li>
              <strong>Mandatory Uncut Unboxing Video (Within 24 Hours):</strong> To claim a refund
              or replacement, you <strong>must</strong> report the issue on our official WhatsApp
              support desk within <strong>24 hours of delivery</strong> along with a{' '}
              <strong>continuous, uncut, unedited unboxing video</strong> clearly showing the sealed
              parcel, shipping label, and damaged/wrong item from start to finish. Claims without a
              continuous unboxing video will be automatically rejected.
            </li>
            <li>
              <strong>Failed Delivery / Customer Refusal:</strong> If delivery fails due to an
              incorrect address, wrong PIN code, unreachable phone number, or refusal to accept a
              valid prepaid parcel, delivery/courier charges are <strong>strictly non-refundable</strong>.
            </li>
            <li>
              <strong>Refund Timeline:</strong> Once a claim is verified and approved, refunds are
              processed to the original UPI/bank account within <strong>3–5 business days</strong>{' '}
              (or an instant replacement is dispatched for Bhavnagar orders).
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            6. Delivery, Loyalty &amp; Account Restrictions
          </h2>
          <p>
            Delivery timelines (Bhavnagar slots and 2–4 day All-India courier) are estimates and may
            be affected by weather, traffic, or courier delays beyond our control. AyurSwift
            reserves the right to cancel suspicious bulk orders, revoke misused coupons or
            AyurCoins, and suspend abusive accounts without prior notice.
          </p>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            7. Governing Law, Jurisdiction &amp; Grievance Redressal
          </h2>
          <p>
            These Terms are governed by the laws of India, including the Consumer Protection
            (E-Commerce) Rules, 2020. Any dispute shall be subject to the{' '}
            <strong>exclusive jurisdiction of the competent courts in Bhavnagar, Gujarat, India</strong>.
          </p>
          <div className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#E6DFD3] text-xs text-[#3F3A32] space-y-1">
            <div className="font-extrabold text-[#134E3A]">
              Grievance Officer (Consumer Protection E-Commerce Rules, 2020)
            </div>
            <div>
              <strong>Name:</strong> Rushiraj Dabhi (Founder &amp; Grievance Officer, AyurSwift)
            </div>
            <div>
              <strong>Email:</strong>{' '}
              <a href="mailto:ayurswift.care@gmail.com" className="text-[#134E3A] font-semibold underline">
                ayurswift.care@gmail.com
              </a>
            </div>
            <div>
              <strong>Phone / WhatsApp:</strong>{' '}
              <a href="https://wa.me/919624766242" target="_blank" rel="noopener noreferrer" className="text-[#134E3A] font-semibold underline">
                +91 96247 66242
              </a>
            </div>
            <div>
              <strong>Registered Operations:</strong> Bhavnagar, Gujarat — 364001, India
            </div>
            <div className="text-[11px] text-[#5C5346] pt-0.5">
              All genuine grievances are acknowledged automatically with a Ticket ID and resolved within 15 days.{' '}
              <Link href="/grievance" className="text-[#134E3A] font-bold underline">
                Open Automated Grievance Portal →
              </Link>
            </div>
          </div>
        </section>

        <div className="pt-4 border-t border-[#EFEAE0] flex items-center justify-between text-xs text-[#5C5346]">
          <Link href="/privacy" className="text-[#134E3A] font-bold hover:underline">
            Read Privacy Policy →
          </Link>
          <span>© 2026 AyurSwift</span>
        </div>
      </div>
    </main>
  );
}
