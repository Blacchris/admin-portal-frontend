import { Link } from 'react-router-dom';
import { useRequests, useStatusCounts } from '../api/hooks';
import { EmptyState, ErrorState, Spinner, StatusBadge } from '../components/ui';
import { SERVICE_LABEL, STATUS_LABEL, STATUS_ORDER, formatDate } from '../lib/format';

export function DashboardPage() {
  const { counts, isError: countsFailed } = useStatusCounts();
  const pending = useRequests('PENDING', 0, 5);

  return (
    <>
      <div className="page-header"><h1>Dashboard</h1></div>

      {countsFailed ? <div className="alert alert-error" role="alert">Some totals could not be loaded.</div> : null}

      <section aria-label="Requests by status" className="stat-grid">
        {STATUS_ORDER.map(status => (
          <Link key={status} to={`/requests?status=${status}`} className="stat">
            <span className="stat-value">{counts[status] ?? '–'}</span>
            <span className="stat-label">{STATUS_LABEL[status]}</span>
          </Link>
        ))}
      </section>

      <section className="card">
        <div className="card-header">
          <h2>Waiting for your decision</h2>
          <Link to="/requests?status=PENDING" className="link">View all pending</Link>
        </div>
        {pending.isLoading ? <Spinner /> : pending.isError ? <ErrorState error={pending.error} onRetry={() => void pending.refetch()} /> : (
          pending.data && pending.data.content.length > 0 ? (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Request</th><th>Customer</th><th>Service</th><th>Preferred date</th><th>Status</th></tr></thead>
                <tbody>
                  {pending.data.content.map(r => (
                    <tr key={r.id}>
                      <td><Link to={`/requests/${r.id}`} className="link">#{r.id}</Link></td>
                      <td>{r.customerName}</td>
                      <td>{SERVICE_LABEL[r.serviceType]}</td>
                      <td>{formatDate(r.preferredDate)}</td>
                      <td><StatusBadge status={r.serviceRequestStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState title="Nothing is waiting" text="New requests from customers will appear here." />
        )}
      </section>
    </>
  );
}
