import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-background text-foreground px-6 py-10 max-w-3xl mx-auto">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8">
        <ArrowLeft className="w-4 h-4" /> Back
      </Link>

      <h1 className="text-3xl font-bold font-heading mb-2">Privacy Policy</h1>
      <p className="text-muted-foreground text-sm mb-8">Last updated: December 5, 2026</p>

      <div className="space-y-8 text-sm leading-relaxed">

        <section>
          <h2 className="text-lg font-semibold mb-2">1. Introduction</h2>
          <p>
            Welcome to <strong>Affiliate Pro X</strong> ("we," "our," or "us"). We are committed to protecting your
            personal information and your right to privacy. This Privacy Policy explains how we collect, use, and
            safeguard your information when you use our mobile application and web platform.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">2. Information We Collect</h2>
          <p className="mb-2">We may collect the following types of information:</p>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li><strong className="text-foreground">Account Information:</strong> Name, email address, and password when you register.</li>
            <li><strong className="text-foreground">Usage Data:</strong> Information about how you use the app, including clicks, conversions, and campaign activity.</li>
            <li><strong className="text-foreground">Payout Preferences:</strong> If you set up payouts, the method you pick (bank transfer or check) and the email to reach you about them. We never ask for or store card numbers or bank account numbers. Plan payments are handled by PayPal (see Section 5).</li>
            <li><strong className="text-foreground">Device Information:</strong> Your browser's description of itself (the "user agent", which names the browser and operating system) and your device's time zone. We use them to spot fake sign-ups, for example when a device's time zone is far from where its connection appears to be, which suggests a VPN.</li>
            <li><strong className="text-foreground">Approximate Location:</strong> Your IP address, and the country, region (such as a state) and city estimated from it, when you sign up or use the app. We keep where you first joined and where you last signed in. We do not collect your precise location or GPS data.</li>
            <li><strong className="text-foreground">Sign-up Attempts:</strong> When anyone tries to create an account, we record the email entered, whether it worked, and the IP address, approximate location, user agent and time zone above, so we can stop fake or repeated sign-ups. These records are kept for security even if no account is created.</li>
            <li><strong className="text-foreground">Veteran Verification Documents:</strong> If you apply for veteran access, the document you upload (PDF, JPG or PNG) is stored privately. Only the person reviewing applications can open it, through a short-lived link. It is deleted when you delete your account.</li>
            <li><strong className="text-foreground">Business Details:</strong> If you use My Business, the business name, facts, call to action and link you enter, so APX can write posts that state only those facts.</li>
            <li><strong className="text-foreground">Link Clicks:</strong> When someone clicks one of your affiliate links, we record the time, the product, and the page they came from, so you can see your clicks. We do not record that person's name, email or IP address.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">3. How We Use Your Information</h2>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li>To provide, operate, and maintain our services.</li>
            <li>To process affiliate link tracking, campaign management, and payout requests.</li>
            <li>To send important account notifications and updates.</li>
            <li>To improve, personalize, and expand our app functionality.</li>
            <li>To detect and prevent fraudulent activity.</li>
            <li>To understand where our members are, so we can offer programs and products available in their area.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">4. Sharing Your Information</h2>
          <p>
            We do not sell, trade, or rent your personal information to third parties. We may share data with
            trusted service providers who assist us in operating our platform, provided they agree to keep your
            information confidential. Customer information may also be shared with third parties, including the
            affiliate networks and vendors whose products appear on Affiliate Pro X, when that is needed to track a
            referral, credit a commission, or handle a complaint about a product. We may also disclose information
            if required by law. See Section 5 for the
            full list of providers we use and what each one receives.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">5. Third-Party Service Providers</h2>
          <p className="mb-2">
            We rely on the following service providers to operate Affiliate Pro X. Each receives only the data
            it needs to perform its function:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li><strong className="text-foreground">Supabase:</strong> our database, authentication, and file storage provider. Receives your account credentials, profile information, and the app data you create — affiliate links, campaigns, click and conversion events, products, generated posts, payouts, and notifications.</li>
            <li><strong className="text-foreground">Vercel:</strong> hosts our website and backend functions. As our infrastructure provider, it processes the data involved in any request you make to the app.</li>
            <li><strong className="text-foreground">PayPal:</strong> processes plan payments and subscriptions. Receives your selected plan, its price, and your Affiliate Pro X account ID so the payment can be matched to your account. You pay on PayPal's own pages, so your card and bank details never touch our servers. (Stripe was used before and is now switched off; no payments go through it.)</li>
            <li><strong className="text-foreground">Resend:</strong> sends transactional emails, such as account and payout notifications. Receives your email address and the content of the email sent to you.</li>
            <li><strong className="text-foreground">Anthropic:</strong> powers our AI features, including the Maya and Atlas assistants, AI-generated post content, and automated content moderation. Receives the text you send to these features, such as chat messages, product details and your My Business facts used to write posts.</li>
            <li><strong className="text-foreground">OpenAI:</strong> turns text into speech for the premium voice option and for the voice-over in AI video ads. Receives only the text being spoken. The free read-aloud voice runs inside your own browser and sends nothing to anyone.</li>
            <li><strong className="text-foreground">JSON2Video:</strong> builds AI video ads for paid members. Receives the ad's script, its voice-over audio and the product pictures used in the ad. It does not receive your name or email.</li>
            <li><strong className="text-foreground">ClickBank:</strong> your ClickBank nickname, if you provide one, is embedded directly into the affiliate links you generate. We do not send any other account data to ClickBank.</li>
            <li><strong className="text-foreground">Digistore24:</strong> we do not integrate directly with Digistore24. If you promote Digistore24 products, you supply your own affiliate link, which we store the same way as any other affiliate link.</li>
            <li><strong className="text-foreground">eBay:</strong> used to find trending products. We search eBay with our own app credentials, so eBay receives only the search terms, never your account details. You do not connect an eBay account to Affiliate Pro X.</li>
            <li><strong className="text-foreground">TikTok:</strong> we generate AI video scripts and captions for TikTok, but do not currently post automatically or connect to your TikTok account. No data is sent to TikTok.</li>
            <li><strong className="text-foreground">Meta (Instagram/Facebook):</strong> if you connect an Instagram Business account, we use it to publish the posts you choose. If you connect a Facebook Page, we keep a Page access token on our servers (never sent to your browser) and use it to post to that Page, as described in Section 6; you can disconnect it at any time.</li>
            <li><strong className="text-foreground">LinkedIn:</strong> if you connect your LinkedIn account, we use it to publish the posts you choose.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">6. Social Media Account Connections</h2>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li><strong className="text-foreground">Token storage:</strong> when you connect a supported platform (currently Instagram, a Facebook Page, or LinkedIn), we store the access token issued by that platform, associated with your account, in our database.</li>
            <li><strong className="text-foreground">Publishing on your behalf:</strong> on Instagram and LinkedIn we publish only the posts you choose. For a Facebook Page you pick how it works: "ask me first" writes a few draft posts each day and posts only the one you approve, or "post automatically" lets APX post one product a day to your Page without asking. You can switch between them or disconnect at any time. We do not access direct messages, contacts, or any other account data beyond what's needed to publish.</li>
            <li><strong className="text-foreground">Retention:</strong> we retain the token until you disconnect the platform in the app or delete your Affiliate Pro X account, whichever happens first.</li>
            <li><strong className="text-foreground">Disconnecting and revoking access:</strong> you can disconnect a platform at any time from the Social Connect page in the app, which deletes the stored token. You can also revoke our access directly from the platform's own settings (for example, Instagram's, Facebook's or LinkedIn's authorized-apps page) at any time — this immediately invalidates the token even if you haven't disconnected it in our app.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">7. Data Retention</h2>
          <p>
            We retain your personal information for as long as your account is active or as needed to provide
            services. You can delete your account at any time with Delete Account in the app's account menu. That
            removes your login, profile, links, products, campaigns, posts, click and sale records, payout settings,
            social connections and veteran documents. Two things are kept: records of payments you made (they are the
            record of money taken, and are marked with your email so they still show who paid), and
            sign-up attempt records kept for security, described in Section 2.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">8. Security</h2>
          <p>
            We implement industry-standard security measures to protect your information. However, no method of
            transmission over the internet is 100% secure. We encourage you to use a strong, unique password
            for your account.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">9. Children's Privacy</h2>
          <p>
            Our app is not directed to children under the age of 13. We do not knowingly collect personal
            information from children. If you believe a child has provided us with personal data, please contact
            us so we can delete it.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">10. Your Rights</h2>
          <p className="mb-2">Depending on your location, you may have the right to:</p>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li>Access the personal data we hold about you.</li>
            <li>Request correction of inaccurate data.</li>
            <li>Request deletion of your data.</li>
            <li>Withdraw consent at any time.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">11. Changes to This Policy</h2>
          <p>
            We may update this Privacy Policy from time to time. We will notify you of any significant changes
            by updating the date at the top of this page. Continued use of the app after changes constitutes
            your acceptance of the updated policy.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">12. Contact Us</h2>
          <p>
            If you have any questions about this Privacy Policy, please contact us at:
          </p>
          <p className="mt-2 text-muted-foreground">
            <strong className="text-foreground">Affiliate Pro X</strong><br />
            Email: <a href="mailto:larrymovius@amhere4utoday.com" className="text-primary underline">larrymovius@amhere4utoday.com</a>
          </p>
        </section>

      </div>
    </div>
  );
}