import Link from 'next/link';

export default function DeniedPage() {
  return (
    <div className="login-wrap">
      <div className="login-card" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 48 }}>⛔</div>
        <h1>Access denied</h1>
        <div className="sub">
          This web console is for <b>Superadmin</b> accounts only. Your account type cannot sign in here.
        </div>
        <div className="note">
          👤 Customers and 🏪 owners: open the <b>Sam Khata mobile app</b> instead.
        </div>
        <Link href="/login" className="btn" style={{ display: 'inline-block', marginTop: 8, padding: '10px 18px' }}>
          Back to login
        </Link>
      </div>
    </div>
  );
}
