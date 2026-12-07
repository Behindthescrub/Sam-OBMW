import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Hisab Khitab — Download the app',
  description:
    'Download the Hisab Khitab Android app: digital khata for customers, billing & inventory for shop owners.',
};

/**
 * Landing page (public):
 *  - Hero with brand lockup and the main "Download App" CTA.
 *  - The APK download link is /download/hisab-khitab.apk (public dir). The
 *    file there is the release build of apps/mobile (see
 *    .github/workflows/android-apk.yml). When a new build replaces it, also
 *    update the size shown on the button.
 *  - Superadmin entry is the small "Admin login" link in the footer.
 */

const APK_URL = '/download/hisab-khitab.apk';

export default function Home() {
  return (
    <div className="landing">
      {/* ---------- top bar ---------- */}
      <header className="l-top">
        <div className="l-top-in">
          <div className="l-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Hisab Khitab logo" width={40} height={40} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/wordmark.png" alt="Hisab Khitab" width={140} />
          </div>
          <nav className="l-nav">
            <a href="#features">Features</a>
            <a href="#roles">Who it&apos;s for</a>
            <a href="#download">Download</a>
            <Link href="/superadmin/shops" className="l-admin-link">
              Admin login
            </Link>
          </nav>
        </div>
      </header>

      {/* ---------- hero ---------- */}
      <section className="l-hero">
        <div className="l-hero-in">
          <div className="l-hero-copy">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="l-hero-logo" src="/logo.png" alt="Hisab Khitab" width={96} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="l-hero-word" src="/wordmark.png" alt="Hisab Khitab" width={280} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="l-hero-tag" src="/tagline.png" alt="" width={220} />
            <h1>Your shop&apos;s khata, now in your pocket</h1>
            <p className="l-lede">
              Customers track their udhaar, shop owners send bills and manage stock —
              everything synced between the app and your shop in real time. No paper
              registers, no forgotten payments.
            </p>
            <div className="l-cta" id="download">
              <a className="l-btn-main" href={APK_URL} download>
                <span className="l-btn-ic">⬇</span>
                <span>
                  <b>Download App</b>
                  <small>Android · free · ~40 MB</small>
                </span>
              </a>
              <a className="l-btn-alt" href="#how">
                How to install
              </a>
            </div>
            <div className="l-cta-note">
              iPhone support is on the roadmap — Android first.
            </div>
          </div>

          <div className="l-hero-side">
            <div className="l-phone">
              <div className="l-phone-notch" />
              <div className="l-phone-head">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="" width={30} />
                <b>Hisab Khitab</b>
              </div>
              <div className="l-phone-body">
                <div className="l-khata-card">
                  <div className="l-khata-name">🏪 Sharma General Store</div>
                  <div className="l-khata-bal">
                    <span>You owe</span>
                    <b>₹ 1,250</b>
                  </div>
                  <div className="l-khata-row"><span>🧾 Atta 10kg — 2 Dec</span><span>₹ 450</span></div>
                  <div className="l-khata-row"><span>🧾 Cooking oil — 28 Nov</span><span>₹ 180</span></div>
                  <div className="l-khata-row"><span>💰 Payment — 25 Nov</span><span className="l-green">− ₹ 500</span></div>
                </div>
                <div className="l-phone-actions">
                  <div>🧾<span>New bill</span></div>
                  <div>📚<span>My khata</span></div>
                  <div>📦<span>Inventory</span></div>
                  <div>🔔<span>Reminders</span></div>
                </div>
                <div className="l-remind">
                  🔔 <b>Reminder:</b> Sharma Store bill due in 3 days
                </div>
              </div>
            </div>
            <div className="l-qr-card">
              <div className="l-qr-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/download-qr.png" alt="Scan to download the Hisab Khitab app" width={132} height={132} />
              </div>
              <div>
                <b>Scan to download</b>
                <span>Point your phone camera here</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- features ---------- */}
      <section className="l-sec" id="features">
        <h2>Everything a khata shop needs</h2>
        <div className="l-feats">
          <div className="l-feat">
            <div className="l-feat-ic">🧾</div>
            <b>Digital khata &amp; billing</b>
            <p>
              Owners raise itemised bills in seconds; customers see every entry,
              payment and running balance in their app — no disputes over memory.
            </p>
          </div>
          <div className="l-feat">
            <div className="l-feat-ic">📦</div>
            <b>Inventory with low-stock alerts</b>
            <p>
              Every bill updates stock automatically. Get alerted before an item
              runs out, so the shop never says &ldquo;out of stock&rdquo; to a regular.
            </p>
          </div>
          <div className="l-feat">
            <div className="l-feat-ic">🔔</div>
            <b>Payment reminders</b>
            <p>
              Automatic reminders before a bill is due — customers get a nudge,
              owners get paid faster, nobody feels awkward asking.
            </p>
          </div>
          <div className="l-feat">
            <div className="l-feat-ic">🔒</div>
            <b>Private &amp; secure</b>
            <p>
              Each person sees only their own account. Data is protected by
              row-level security — even we can&apos;t browse your khata.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- roles ---------- */}
      <section className="l-sec l-sec-alt" id="roles">
        <h2>One app, two sides</h2>
        <div className="l-roles">
          <div className="l-role">
            <div className="l-role-tag">👤 For customers</div>
            <ul>
              <li>See your udhaar at every linked shop in one place</li>
              <li>Get billed instantly — check items and prices yourself</li>
              <li>Pay in cash or UPI and watch the balance drop</li>
              <li>Reminders before due dates, history forever</li>
            </ul>
          </div>
          <div className="l-role">
            <div className="l-role-tag">🏪 For shop owners</div>
            <ul>
              <li>Raise bills in seconds — stock updates itself</li>
              <li>Track every customer&apos;s balance and overdue days</li>
              <li>Low-stock alerts and simple inventory reports</li>
              <li>Send reminders without the awkward phone call</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- how to install ---------- */}
      <section className="l-sec" id="how">
        <h2>How to install</h2>
        <ol className="l-steps">
          <li>
            <b>Tap Download App</b> (or scan the QR code) on your Android phone.
          </li>
          <li>
            Open the downloaded file. Android will ask to allow installs from
            your browser once — tap <b>Settings → Allow from this source</b>.
          </li>
          <li>
            Tap <b>Install</b>. Open Hisab Khitab, sign up with your mobile
            number or email, and choose <b>Customer</b> or <b>Shop owner</b>.
          </li>
          <li>
            That&apos;s it — your khata is live. Ask your shop to connect, or add
            your first customer.
          </li>
        </ol>
      </section>

      {/* ---------- footer ---------- */}
      <footer className="l-foot">
        <div className="l-foot-in">
          <div className="l-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" width={28} height={28} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/wordmark.png" alt="Hisab Khitab" width={110} />
          </div>
          <div className="l-foot-links">
            <a href="#download">Download app</a>
            <Link href="/superadmin/shops">Admin login</Link>
            <a href="https://github.com/Behindthescrub/Sam-OBMW" target="_blank" rel="noreferrer">
              Source
            </a>
          </div>
          <div className="l-foot-note">
            © {new Date().getFullYear()} Hisab Khitab · Made for neighbourhood shops
          </div>
        </div>
      </footer>
    </div>
  );
}
