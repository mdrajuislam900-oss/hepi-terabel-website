import { ArrowLeft, FileText, Mail, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';

interface LegalPageProps {
  onBackHome: () => void;
  onNavigateLegal: (page: 'privacy' | 'terms') => void;
}

const EFFECTIVE_DATE = 'December 22, 2026';
const WEBSITE_URL = 'https://hepi-terabel-website.vercel.app';

function LegalShell({
  active,
  title,
  subtitle,
  onBackHome,
  onNavigateLegal,
  children,
}: {
  active: 'privacy' | 'terms';
  title: string;
  subtitle: string;
  onBackHome: () => void;
  onNavigateLegal: (page: 'privacy' | 'terms') => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-[#F7F7F4] py-10 sm:py-14">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-6">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-[#111111] hover:text-[#FFD600] border border-[#E5E5DF] text-xs font-bold text-[#111111] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            Back to Home
          </button>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E5E5DF]">
            <a
              href="/privacy-policy"
              onClick={(e) => {
                e.preventDefault();
                onNavigateLegal('privacy');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                active === 'privacy'
                  ? 'bg-[#111111] text-[#FFD600]'
                  : 'text-neutral-600 hover:text-[#111111] hover:bg-[#F7F7F4]'
              }`}
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigateLegal('terms');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                active === 'terms'
                  ? 'bg-[#111111] text-[#FFD600]'
                  : 'text-neutral-600 hover:text-[#111111] hover:bg-[#F7F7F4]'
              }`}
            >
              Terms &amp; Conditions
            </a>
          </div>
        </div>

        {/* Hero Card */}
        <div className="rounded-3xl bg-[#111111] text-white p-7 sm:p-10 space-y-4 border border-black">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFD600] text-[#111111] text-[11px] font-extrabold tracking-wide uppercase">
            {active === 'privacy' ? (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <FileText className="w-3.5 h-3.5 shrink-0" />
            )}
            {APP_CONFIG.brandName} Legal
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            {title}
          </h1>
          <p className="text-sm sm:text-base text-neutral-300 leading-relaxed max-w-2xl">
            {subtitle}
          </p>
          <p className="text-xs text-neutral-400 pt-1">
            Last Updated: <strong className="text-white">{EFFECTIVE_DATE}</strong> &middot; Website:{' '}
            <a
              href={WEBSITE_URL}
              className="text-[#FFD600] hover:underline break-all"
            >
              {WEBSITE_URL}
            </a>
          </p>
        </div>

        {/* Document Body */}
        <article className="rounded-3xl bg-white border border-[#E5E5DF] p-6 sm:p-10 space-y-8 text-sm sm:text-[15px] text-neutral-700 leading-relaxed">
          {children}

          {/* Contact Block */}
          <section className="rounded-2xl bg-[#FFF9D6] border border-[#F0D64F] p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-lg font-extrabold text-[#111111]">
              Contact &amp; Support
            </h2>
            <p className="text-sm text-neutral-800">
              If you have questions, feedback, privacy concerns, or account/data deletion requests, reach out to the {APP_CONFIG.brandName} team directly:
            </p>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 pt-1 text-sm font-bold text-[#111111]">
              <a
                href={APP_CONFIG.supportEmailHref}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#111111]/15 hover:border-[#111111] transition-colors"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span className="break-all">{APP_CONFIG.supportEmail}</span>
              </a>
              <a
                href={APP_CONFIG.supportPhoneHref}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#111111]/15 hover:border-[#111111] transition-colors tabular-nums"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>{APP_CONFIG.supportPhone}</span>
              </a>
              <a
                href={APP_CONFIG.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-neutral-800 text-[#FFD600] transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp Support</span>
              </a>
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}

function LegalSection({ number, heading, children }: { number: string; heading: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 pb-6 border-b border-[#E5E5DF] last:border-b-0 last:pb-0">
      <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#111111] flex items-baseline gap-2.5">
        <span className="text-xs font-extrabold px-2 py-0.5 rounded-md bg-[#FFD600] text-[#111111] shrink-0 tabular-nums">
          {number}
        </span>
        <span>{heading}</span>
      </h2>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

export function PrivacyPolicyPage({ onBackHome, onNavigateLegal }: LegalPageProps) {
  return (
    <LegalShell
      active="privacy"
      title="Privacy Policy"
      subtitle="How Hepi Terabel collects, uses, stores, protects, and deletes personal information across our Android app and website."
      onBackHome={onBackHome}
      onNavigateLegal={onNavigateLegal}
    >
      <p>
        Welcome to <strong>{APP_CONFIG.brandName}</strong> (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;). This Privacy Policy explains how we collect, use, store, and safeguard information when you use the {APP_CONFIG.brandName} Android mobile application (Rider, Captain, and Distributor flows) or visit our website at{' '}
        <a href={WEBSITE_URL} className="font-semibold text-[#111111] underline underline-offset-2">
          {WEBSITE_URL}
        </a>
        . By creating an account or using our services, you agree to the practices described below.
      </p>

      <LegalSection number="01" heading="Account Information We Collect">
        <p>When you register or sign in to {APP_CONFIG.brandName}, we collect basic account details necessary to identify and secure your account:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>+91 Mobile Number:</strong> Used as your primary contact identifier for account sign-in, ride coordination, and support communication.
          </li>
          <li>
            <strong>Recovery Email Address:</strong> Used for account recovery, important notifications, verification alerts, and distributor application updates.
          </li>
          <li>
            <strong>Password (via Firebase Authentication):</strong> Account authentication is handled through Google Firebase Authentication where applicable so credentials are processed securely and never exposed publicly in the app interface.
          </li>
          <li>
            <strong>Profile Details:</strong> Your full name, city/district/area, user role (Rider, Captain, or Distributor), and optional ratings/reviews you submit on the website.
          </li>
        </ul>
      </LegalSection>

      <LegalSection number="02" heading="Role & KYC Verification Details (Captains & Distributors)">
        <p>
          To maintain safety and verify local partners across West Bengal, we collect identity and compliance documents when you apply as a <strong>Captain</strong> or <strong>Distributor</strong>:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Distributor Applicants:</strong> Name, +91 mobile number, email address, city/town/block, district, business experience, and KYC photo uploads (Aadhaar Card, PAN Card, and Voter ID Card).
          </li>
          <li>
            <strong>Captains:</strong> Name, mobile number, vehicle type (Bike, Auto, or Cab), vehicle registration details, Driving License, Vehicle RC, identity proof (such as Aadhaar/PAN), and profile photo.
          </li>
        </ul>
        <p>
          KYC images submitted on the website are compressed client-side before submission and used strictly for identity verification, partner onboarding, and fraud prevention by authorized administrators.
        </p>
      </LegalSection>

      <LegalSection number="03" heading="GPS & Location Data">
        <p>Location access is essential for ride-hailing functionality in the {APP_CONFIG.brandName} Android app:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Riders:</strong> Precise or approximate GPS location is used to detect pickup points, calculate route distances and upfront fares, match nearby Bike, Auto, or Cab Captains, and display live trip tracking.
          </li>
          <li>
            <strong>Captains:</strong> Location data is used while online or on an active trip to receive nearby ride requests, navigate to pickup and drop-off points, and share real-time progress with the matched Rider.
          </li>
        </ul>
        <p>
          We do not collect location data to sell to advertisers. You can manage or revoke location permissions anytime in your Android device settings, though disabling location will prevent ride booking and live tracking from working properly.
        </p>
      </LegalSection>

      <LegalSection number="04" heading="How We Use Your Information">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Create and manage Rider, Captain, Distributor, and Admin accounts.</li>
          <li>Facilitate ride booking, dispatching, live GPS tracking, fare calculation, and Cash/UPI payment confirmation.</li>
          <li>Review KYC documents, approve/reject partner applications, and track application status via reference IDs.</li>
          <li>Calculate wallet balances, partner commissions, and withdrawal requests.</li>
          <li>Provide customer support, send critical app update notifications, and maintain platform security against spam or fraud.</li>
        </ul>
      </LegalSection>

      <LegalSection number="05" heading="Firebase Data Storage & Security">
        <p>
          {APP_CONFIG.brandName} stores application and ride data using <strong>Google Firebase</strong> infrastructure, including Firebase Authentication and Firebase Realtime Database (hosted in the <code>asia-southeast1</code> region).
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Data transmitted between your device/browser and Firebase is encrypted in transit over HTTPS/TLS.</li>
          <li>Administrative controls and KYC records are restricted to authorized {APP_CONFIG.brandName} personnel.</li>
          <li>We review our database rules and access controls regularly; however, no internet-based storage system can guarantee 100% absolute security. Please protect your login credentials and never share your password with anyone.</li>
        </ul>
      </LegalSection>

      <LegalSection number="06" heading="Limited Data Sharing">
        <p>We <strong>do not sell</strong> or rent your personal information to third-party marketers or advertisers. We share limited data only when operationally necessary:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Between Matched Riders &amp; Captains:</strong> During an active ride, essential details (such as first name, phone number, pickup/drop location, vehicle type, and live location) are shared so both parties can complete the trip.
          </li>
          <li>
            <strong>Authorized Distributors &amp; Admins:</strong> Partner onboarding, KYC verification, payout processing, and safety moderation require authorized internal review.
          </li>
          <li>
            <strong>Service Providers:</strong> Google Firebase for hosting, authentication, and real-time database sync.
          </li>
          <li>
            <strong>Legal Compliance:</strong> If required by applicable Indian law, court order, or valid law-enforcement request.
          </li>
        </ul>
      </LegalSection>

      <LegalSection number="07" heading="Data Retention & Account Deletion Requests">
        <p>
          We retain your account, ride, and KYC data only as long as your account remains active or as required to provide services, resolve disputes, calculate commissions/withdrawals, or satisfy legal obligations.
        </p>
        <p>
          <strong>How to Request Data or Account Deletion:</strong> You may request permanent deletion of your {APP_CONFIG.brandName} account, profile, contact info, or uploaded KYC documents at any time by emailing{' '}
          <a href={APP_CONFIG.supportEmailHref} className="font-semibold text-[#111111] underline underline-offset-2">
            {APP_CONFIG.supportEmail}
          </a>{' '}
          with the subject <em>&ldquo;Account / Data Deletion Request&rdquo;</em> along with your registered +91 mobile number or Distributor Reference ID (if applicable), or by calling/WhatsApp messaging{' '}
          <a href={APP_CONFIG.supportPhoneHref} className="font-semibold text-[#111111] underline underline-offset-2 tabular-nums">
            {APP_CONFIG.supportPhone}
          </a>
          . We verify ownership and process valid deletion requests promptly (typically within 7 business days), except for limited transaction or legal records required by law.
        </p>
      </LegalSection>

      <LegalSection number="08" heading="Children's Privacy">
        <p>
          {APP_CONFIG.brandName} is intended strictly for users aged <strong>18 years and older</strong>. We do not knowingly collect personal information from children or minors under 18. If you believe a minor has submitted personal details, contact us immediately and we will remove the data.
        </p>
      </LegalSection>

      <LegalSection number="09" heading="Updates to This Policy">
        <p>
          We may update this Privacy Policy periodically as we add features or comply with legal or Google Play requirements. Updated versions will be posted at{' '}
          <a href="/privacy-policy" className="font-semibold text-[#111111] underline underline-offset-2">
            /privacy-policy
          </a>{' '}
          with a revised &ldquo;Last Updated&rdquo; date.
        </p>
      </LegalSection>
    </LegalShell>
  );
}

export function TermsAndConditionsPage({ onBackHome, onNavigateLegal }: LegalPageProps) {
  return (
    <LegalShell
      active="terms"
      title="Terms & Conditions"
      subtitle="The rules and responsibilities governing Riders, Captains, Distributors, and Administrators using the Hepi Terabel platform."
      onBackHome={onBackHome}
      onNavigateLegal={onNavigateLegal}
    >
      <p>
        These Terms &amp; Conditions (&ldquo;Terms&rdquo;) govern your access to and use of the <strong>{APP_CONFIG.brandName}</strong> Android application, website ({WEBSITE_URL}), and related ride-hailing or partner services. By registering, booking a ride, driving as a Captain, applying as a Distributor, or accessing the Admin Panel, you agree to follow these Terms.
      </p>

      <LegalSection number="01" heading="18+ Eligibility">
        <p>
          You must be at least <strong>18 years of age</strong> and legally capable of entering into a binding agreement under Indian law to create an account, book rides independently, drive as a Captain, or operate as a Distributor on {APP_CONFIG.brandName}.
        </p>
      </LegalSection>

      <LegalSection number="02" heading="Accurate Account & KYC Information">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>You agree to provide truthful, accurate, and up-to-date details including your name, +91 mobile number, recovery email, and location/area.</li>
          <li>Captains and Distributors must submit authentic, unaltered KYC documents belonging solely to them (e.g., Aadhaar, PAN, Voter ID, Driving License, Vehicle RC).</li>
          <li>You are responsible for keeping your password, Distributor ID, and account access strictly confidential and notifying us immediately of any unauthorized activity.</li>
        </ul>
      </LegalSection>

      <LegalSection number="03" heading="Rider Responsibilities">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Provide accurate pickup and drop-off points and remain ready to board once a Captain arrives.</li>
          <li>Treat Captains respectfully and refrain from abusive language, harassment, intoxication-related misconduct, illegal items, or property damage.</li>
          <li>Pay the agreed ride fare promptly upon trip completion using supported <strong>Cash or UPI</strong> payment options.</li>
          <li>Do not place fake, spam, or prank ride bookings or misuse location/contact details obtained during a ride.</li>
          <li>For Bike Taxi rides, wear a helmet and follow all safety instructions during travel.</li>
        </ul>
      </LegalSection>

      <LegalSection number="04" heading="Captain Responsibilities">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Hold a valid Indian <strong>Driving License</strong> appropriate for the registered vehicle type (Bike, Auto, or Cab).</li>
          <li>Maintain valid <strong>vehicle registration (RC)</strong>, active <strong>motor insurance</strong>, pollution/fitness certificates as applicable, and a safe, roadworthy vehicle.</li>
          <li>Follow all local transport laws, speed limits, helmet mandates, and traffic rules in West Bengal and across India.</li>
          <li>Collect only the displayed trip fare via Cash or UPI with transparent, honest conduct—no overcharging, unauthorized detours, or harassment.</li>
          <li>Never operate a vehicle under the influence of alcohol, drugs, or unsafe fatigue.</li>
        </ul>
      </LegalSection>

      <LegalSection number="05" heading="Distributor & Admin Authorized Access">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Distributor and Admin panels are restricted exclusively to authorized partners with issued credentials (such as Distributor ID &amp; Password or authorized Admin login).</li>
          <li>Authorized users must protect confidential Rider, Captain, financial, and KYC data and must never copy, leak, sell, or misuse personal records outside official platform duties.</li>
          <li>Submitting fraudulent referrals, duplicate applications, or attempting unauthorized access to any {APP_CONFIG.brandName} database or admin endpoint is strictly prohibited.</li>
        </ul>
      </LegalSection>

      <LegalSection number="06" heading="Fares, Payments & Commission Updates">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Ride fares are calculated based on vehicle category (Bike, Auto, Cab), base fare, distance, and duration rates configured inside the platform.</li>
          <li>Payments between Riders and Captains are settled directly via <strong>Cash or UPI</strong> unless additional payment methods are introduced in future updates.</li>
          <li>{APP_CONFIG.brandName} may revise fare rates, platform fees, or Captain and Distributor commission percentages (including default and custom distributor rates) periodically. Updated rates apply prospectively and are reflected live inside the app and admin configuration.</li>
        </ul>
      </LegalSection>

      <LegalSection number="07" heading="Account Suspension & Termination">
        <p>We reserve the right to temporarily suspend, block, or permanently terminate any account without prior notice if we detect:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Fake, forged, expired, or mismatched KYC documents or vehicle records.</li>
          <li>Fraudulent bookings, commission manipulation, payment evasion, or unauthorized system access.</li>
          <li>Safety complaints, harassment, illegal activity, reckless driving, or repeated violations of these Terms.</li>
          <li>Abusive reviews, spam, or misuse of another person&apos;s contact information.</li>
        </ul>
        <p>
          You may also deactivate or request deletion of your account at any time by contacting our support team listed below.
        </p>
      </LegalSection>

      <LegalSection number="08" heading="Limitation of Liability & Platform Role">
        <p>
          {APP_CONFIG.brandName} operates as a technology platform that connects Riders seeking rides with independent local Captains and Distributors. Captains are responsible for their own driving, vehicles, licensing, insurance, and compliance with traffic laws.
        </p>
        <p>
          To the fullest extent permitted by applicable Indian law, {APP_CONFIG.brandName} is not liable for indirect, incidental, consequential, or punitive damages—including delays, cancellations, loss of personal belongings, third-party disputes, network outages, or accidents occurring during independent transportation services. Our services are provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis.
        </p>
      </LegalSection>

      <LegalSection number="09" heading="Changes to Terms & Governing Law">
        <p>
          We may update these Terms from time to time. Continued use of the {APP_CONFIG.brandName} app or website after changes are published at{' '}
          <a href="/terms" className="font-semibold text-[#111111] underline underline-offset-2">
            /terms
          </a>{' '}
          constitutes your acceptance of the updated Terms. These Terms are governed by the laws of India, with jurisdiction in West Bengal.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
