import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";

export default function TermsOfUsePage() {
  return (
    <div className="min-h-screen bg-[#06080A] text-white flex flex-col items-center py-20 px-4 relative overflow-hidden">
      
      {/* Background Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[800px] h-[500px] bg-[#009F2F]/20 blur-[120px] rounded-full pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 w-full max-w-4xl text-center mb-12">
        <Link href="/" className="inline-block mb-8 hover:scale-105 transition-transform">
          <div className="relative w-40 h-12 mx-auto">
            <Image src="/homepage/logo.png" alt="Shoption Logo" fill className="object-contain" />
          </div>
        </Link>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4 text-white">Terms Of Use</h1>
        <p className="text-[#8e95a0] text-lg">This policy shall come into force with effect from 00:00 hours of 26th July 2019</p>
      </div>

      {/* Content Container */}
      <div className="relative z-10 w-full max-w-4xl bg-white/5 border border-white/10 rounded-2xl p-6 md:p-10 backdrop-blur-md">
        
        <div className="space-y-10 text-[15px] leading-relaxed">
          
          <section>
            <p className="text-[#8e95a0] mb-4">
              The following demonstrates User Agreement (here-in-after referred to as an "Agreement") between Shoption Private Limited ("Shoption", "We", "Our", "Us") a company duly registered under the provisions of the Indian Companies Act 2013 with its registered office at Office address and the Website www.shoption.in and the mobile application (hereinafter referred to as "Platform") and the users of the Platform ("You", "Your, "User", "Users", "User(s)", "Seller","Seller(s)", "Buyer","Buyer(s)").
            </p>
            <p className="text-[#8e95a0] mb-4">
              This document and such other rules and policies of the Platform (including but not limited to Return & Undelivered Shipment Policy, Privacy Policy, Product Listing Policy, Infringement Policy, Anti-Counterfeiting Policy) as may be amended from time to time are collectively referred to below as the "Terms". We reserve the right, at our sole discretion, to change, modify, add or remove portions of these Terms, at any time without any prior written notice to you. By accessing, browsing, or otherwise using the Platform or using the Services, including following the posting of changes, User agrees to accept and be bound by the Terms (as may be amended from time to time). It is your responsibility to review these Terms periodically for any updates and/or changes. Please do not use the Services or access the Platform if you do not accept the Terms or are unable to be bound by the Terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-4">Application and Acceptance of the Terms</h2>
            <p className="text-[#8e95a0]">
              Your use of the Platform and Shoption's service(s), feature(s), functionality, software and product(s) (collectively the "Service(s)" hereinafter) is subject to the terms and conditions contained in this document as well as the Return & Undelivered Shipment Policy, Privacy Policy, Product Listing Policy, Infringement Policy, Anti-Counterfeiting Policy and any other rules and policies of the Platform that Shoption may publish from time to time. You must read Shoption's, Privacy Policy and Credit Line Policy, which governs the collection, use, and disclosure of personal information about User(s). You accept the terms of the Privacy Policy and agree to the use of the personal information about you in accordance with the Privacy Policy.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-4">Provision of Services</h2>
            <ul className="list-disc list-outside ml-5 text-[#8e95a0] space-y-4">
              <li>You must register on the Platform in order to access and use the Service(s). Further, Shoption reserves the right, without prior notice, to restrict access to or use of certain Service(s) (or any features within the Service(s)) subject to other conditions that Shoption may impose in its discretion.</li>
              <li>In case you avail service(s) while accessing the Platform, that may be supported and/or provided by third party service provider(s), for all such services your contracting entity will be such third party service provider(s), as the case may be. Shoption disclaims all liability for any claims that may arise pursuant to your use of service(s) provided by such third party service provider(s).</li>
              <li>User agrees and confirms that any Service(s) provided to you by Shoption are on best efforts basis and Shoption may engage service(s) of third party service provider(s) to facilitate such service(s) to you. We shall not in any manner be liable to you for failure or delay in providing the Service(s) or for any temporary disablement, permanent discontinuance of the Service(s) by us or for any consequences resulting from such actions or reason(s) that are beyond our reasonable control.</li>
              <li>User acknowledges that the Service(s) are being provided to you on a 'as is' and 'as available' basis and may be interrupted while browsing, transacting, using or uploading information on the Platform. User agrees that we reserve the right to suspend the Service(s), forthwith without assigning any reason whatsoever, at our sole discretion.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-4">User Eligibility</h2>
            <p className="text-[#8e95a0] mb-4">
              User(s) means any individual or business entity/organization that legally operates in India or in other countries, uses and has the right to use the services provided by Platform. Our services are available only to those individuals or companies who can form legally binding contracts under the applicable law i.e. Indian Contract Act, 1872. As a minor if you wish to purchase or sell an item on the Platform such purchase or sale may be made by Your legal guardian or parents who have registered as users of the Platform.
            </p>
            <p className="text-[#8e95a0]">
              If you are registering as a business entity, you represent that you are duly authorized by the business entity to accept this User Agreement and you have the authority to bind that business entity to this User Agreement.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-white mb-4">User Accounts and Verification of Account</h2>
            <ul className="list-disc list-outside ml-5 text-[#8e95a0] space-y-4">
              <li>User must be registered on the Platform to access or avail the Services for its commercial purposes. Except with Shoption's approval, one user may only register one account on the Platform.</li>
              <li>A set of user ID and OTP (One Time Password) / password is unique to a single account. Any action triggered on your user account on the Platform or by using the unique OTP will be deemed to have been authorized by you and with your express consent.</li>
              <li>When you access the Platform you are electronically communicating with Shoption. Shoption may communicate with you by e-mail, SMS, WhatsApp messages or messages through other modes of communication, phone call or by posting notices on the Platform or by sending in-app notifications.</li>
            </ul>
          </section>

        </div>
      </div>

      {/* Back to Home Button */}
      <div className="relative z-10 mt-12">
        <Link href="/" className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white/5 border border-white/10 hover:border-[#009F2F] hover:bg-[#009F2F]/10 rounded-xl text-white font-medium transition-all group">
          <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
          Back to Home
        </Link>
      </div>

    </div>
  );
}
