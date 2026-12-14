import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { PAGE_SIZE, useRequests, useStatusCounts } from '../api/hooks';
import { EmptyState, ErrorState, Pagination, Spinner, StatusBadge } from '../components/ui';
import { SERVICE_LABEL, STATUS_LABEL, STATUS_ORDER, formatDate, isStatus } from '../lib/format';

export function RequestsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const rawStatus = params.get('status');
  const status = isStatus(rawStatus) ? rawStatus : 'PENDING';
  const rawPage = Number(params.get('page') ?? '1');
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage - 1 : 0; // the URL is 1-based, the API 0-based

  const { counts } = useStatusCounts();
  const { data, isLoading, isError, error, refetch, isFetching } = useRequests(status, page);

  const goToPage = (next: number) => setParams({ status, page: String(next + 1) });

  return (
    <>
      <div className="page-header"><h1>Service requests</h1></div>

      <div className="tabs" role="navigation" aria-label="Filter by status">
        {STATUS_ORDER.map(s => (
          <Link key={s} to={`/requests?status=${s}`} className={s === status ? 'tab active' : 'tab'} aria-current={s === status ? 'page' : undefined}>
            {STATUS_LABEL[s]}
            {counts[s] !== undefined ? <span className="tab-count">{counts[s]}</span> : null}
          </Link>
        ))}
      </div>

      <section className="card">
        {isLoading ? <Spinner /> : isError ? <ErrorState error={error} onRetry={() => void refetch()} /> : data && data.content.length > 0 ? (
          <>
            <div className="table-wrap" aria-busy={isFetching}>
              <table className="table table-clickable">
                <thead>
                  <tr><th>Request</th><th>Customer</th><th>Service</th><th>Preferred date</th><th>Submitted</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {data.content.map(r => (
                    <tr key={r.id} onClick={() => navigate(`/requests/${r.id}`)}>
                      <td><Link to={`/requests/${r.id}`} className="link" onClick={e => e.stopPropagation()}>#{r.id}</Link></td>
                      <td>{r.customerName}</td>
                      <td>{SERVICE_LABEL[r.serviceType]}</td>
                      <td>{formatDate(r.preferredDate)}</td>
                      <td>{formatDate(r.createdAt)}</td>
                      <td><StatusBadge status={r.serviceRequestStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.number} totalPages={data.totalPages} totalElements={data.totalElements} size={PAGE_SIZE} onPage={goToPage} />
          </>
        ) : <EmptyState title={`No ${STATUS_LABEL[status].toLowerCase()} requests`} />}
      </section>
    </>
  );
}
