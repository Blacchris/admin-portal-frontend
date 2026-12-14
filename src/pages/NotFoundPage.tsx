import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="state">
      <strong>Page not found</strong>
      <p className="muted">The page you are looking for does not exist.</p>
      <Link to="/" className="btn">Back to dashboard</Link>
    </div>
  );
}
