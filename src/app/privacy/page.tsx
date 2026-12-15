import Link from 'next/link';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy & Data Protection (DPDP Act) | AyurSwift',
  description:
    'Strict privacy, encryption, GPS/notification permission rules, and 1-tap data erasure policy for AyurSwift under India DPDP Act, 2023.',
};

export default function PrivacyPolicyPage() {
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
            Effective Date: 15 December 2026 • Compliant with India DPDP Act, 2023
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#134E3A]">
            Privacy Policy &amp; Data Security Guidelines
          </h1>
          <p className="text-xs sm:text-sm text-[#5C5346] leading-relaxed">
            <strong>AyurSwift</strong> (<span className="font-semibold">www.ayurswift.in</span>)
            respects your privacy and enforces strict data minimization and security standards under
            the <strong>Digital Personal Data Protection Act, 2023 (India)</strong> and the
            Information Technology (Reasonable Security Practices) Rules, 2011.
          </p>
        </header>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            1. Exact Information We Collect
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Order &amp; Delivery Details:</strong> Full name, 10-digit mobile number,
              street address, landmark, city, and 6-digit PIN code.
            </li>
            <li>
              <strong>Optional GPS Location Pin:</strong> Only if you explicitly tap{' '}
              <em>&ldquo;Pin My Exact GPS Location&rdquo;</em> or grant browser location permission,
              we capture your exact latitude/longitude coordinates strictly to guide local riders to
              your doorstep.
            </li>
            <li>
              <strong>Payment Verification Reference:</strong> Only the UPI UTR/Transaction ID you
              submit to confirm payment. <strong>We NEVER collect, see, or store</strong> your UPI
              PIN, bank password, debit/credit card number, or CVV.
            </li>
            <li>
              <strong>On-Device Preferences:</strong> Cart items, wishlist, recently viewed
              products, and saved addresses are stored locally on your device for instant loading.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            2. Strict Purpose Limitation &amp; Zero Data Selling
          </h2>
          <p>
            Your personal data is used <strong>strictly</strong> to: (a) pack and deliver your
            orders, (b) generate official GST Tax Invoices / Retail Cash Memos, (c) verify UPI
            payments and prevent fraud, and (d) send live order status updates.{' '}
            <strong>
              AyurSwift NEVER sells, rents, or trades your phone number, address, or health purchase
              history to third-party advertisers or data brokers.
            </strong>
          </p>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            3. Controlled Third-Party Sharing
          </h2>
          <p>
            We share only the minimum required delivery details (name, phone, drop address/GPS pin)
            with trusted logistics partners (such as local Bhavnagar delivery riders, Rapido Parcel,
            or All-India courier partners) solely to complete delivery. Our cloud infrastructure
            runs on encrypted, industry-standard providers (Vercel &amp; Supabase in Mumbai, India
            region).
          </p>
        </section>

        <section className="p-4 rounded-2xl bg-[#FAF7F0] border border-[#E6DFD3] space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            4. Security Architecture &amp; Safeguards
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>All traffic is enforced over <strong>HTTPS / TLS encryption</strong> with HSTS.</li>
            <li>
              Strict Content Security Policy (CSP), anti-bot checkout verification, and API rate
              limiting protect against unauthorized scraping and abuse.
            </li>
            <li>
              Administrative access is protected by encrypted HttpOnly sessions, 2FA/Passkey
              controls, and strict allowlisting.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            5. Your Rights &amp; 1-Tap Data Deletion (DPDP Act)
          </h2>
          <p>
            You have the right to access, correct, withdraw consent for, or permanently erase your
            personal profile data at any time. You can clear your saved data directly from{' '}
            <strong>Profile → Store &amp; Privacy</strong> inside the app (which invokes our
            automated erasure endpoint). Statutory GST/accounting invoice records are retained only
            for the legally mandated tax period under Indian law.
          </p>
        </section>

        <section className="space-y-2 text-xs sm:text-sm text-[#3F3A32] leading-relaxed">
          <h2 className="text-base sm:text-lg font-bold text-[#134E3A]">
            6. Permissions, Children&apos;s Privacy &amp; Grievance Officer
          </h2>
          <p>
            Location and Notification permissions are optional and can be revoked anytime in your
            device or browser settings. AyurSwift does not knowingly collect personal data from
            children under 18 without parental consent.
          </p>
          <div className="p-3.5 rounded-2xl bg-[#FAF7F0] border border-[#E6DFD3] text-xs text-[#3F3A32] space-y-1">
            <div className="font-extrabold text-[#134E3A]">
              Data Protection &amp; Grievance Officer (India DPDP Act, 2023)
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
            <div className="pt-0.5">
              <Link href="/grievance" className="text-[#134E3A] font-bold underline">
                File or Track a Grievance / Data Request →
              </Link>
            </div>
          </div>
        </section>

        <div className="pt-4 border-t border-[#EFEAE0] flex items-center justify-between text-xs text-[#5C5346]">
          <Link href="/terms" className="text-[#134E3A] font-bold hover:underline">
            Read Terms &amp; Refund Policy →
          </Link>
          <span>© 2026 AyurSwift</span>
        </div>
      </div>
    </main>
  );
}
