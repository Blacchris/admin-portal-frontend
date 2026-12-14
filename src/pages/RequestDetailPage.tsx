import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import { useRequest } from '../api/hooks';
import { quotationsApi, requestsApi } from '../api/endpoints';
import type { RequestDetail, ServiceRequestStatus } from '../api/types';
import { ConfirmDialog, ErrorState, FormError, Modal, Spinner, StatusBadge } from '../components/ui';
import { SERVICE_LABEL, formatDate, formatDateTime, formatMoney, parseAmount } from '../lib/format';

type DialogName = 'quote' | 'editQuote' | 'withdraw' | 'reject' | 'start' | 'complete';

export function RequestDetailPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();
  const { data: request, isLoading, isError, error, refetch } = useRequest(id);
  const [dialog, setDialog] = useState<DialogName | null>(null);

  // Any change to a request can alter the lists and the dashboard counts too, so refresh them all.
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['request', id] }),
    queryClient.invalidateQueries({ queryKey: ['requests'] }),
  ]);

  const act = useMutation({
    mutationFn: (job: () => Promise<unknown>) => job(),
    onSuccess: async () => { await refresh(); setDialog(null); },
  });

  const open = (name: DialogName) => { act.reset(); setDialog(name); };
  const close = () => { if (!act.isPending) setDialog(null); };

  const setStatus = (status: ServiceRequestStatus, reason?: string) =>
    act.mutate(() => requestsApi.updateStatus(id, status, reason));

  if (!Number.isInteger(id)) return <ErrorState error={new Error('Invalid request number.')} />;
  if (isLoading) return <Spinner />;
  if (isError || !request) {
    const missing = error instanceof ApiError && error.status === 404;
    return <ErrorState error={missing ? new Error(`Request #${id} was not found. It may have been deleted.`) : error} onRetry={missing ? undefined : () => void refetch()} />;
  }

  const status = request.serviceRequestStatus;
  const quotation = request.quotation;
  const declinedByCustomer = status === 'REJECTED' && quotation?.status === 'REJECTED';

  return (
    <>
      <div className="breadcrumb"><Link to={`/requests?status=${status}`} className="link">← Service requests</Link></div>
      <div className="page-header">
        <h1>Request #{request.id}</h1>
        <StatusBadge status={status} />
      </div>

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <h2>Request details</h2>
            <dl className="dl">
              <dt>Service</dt><dd>{SERVICE_LABEL[request.serviceType]}</dd>
              <dt>Description</dt><dd>{request.description?.trim() || <span className="muted">None provided</span>}</dd>
              <dt>Address</dt><dd>{request.address}</dd>
              <dt>District</dt><dd>{request.districtInfo?.name ?? '—'}</dd>
              <dt>Preferred date</dt><dd>{formatDateTime(request.preferredDate)}</dd>
              <dt>Submitted</dt><dd>{formatDateTime(request.createdAt)}</dd>
            </dl>
          </section>

          {quotation ? (
            <section className="card">
              <h2>Quotation</h2>
              <dl className="dl">
                <dt>Amount</dt><dd><strong>{formatMoney(quotation.amount)}</strong></dd>
                <dt>Status</dt><dd>{quotationLabel(quotation.status)}</dd>
                <dt>Notes</dt><dd>{quotation.description?.trim() || <span className="muted">None</span>}</dd>
              </dl>
            </section>
          ) : null}

          {status === 'REJECTED' ? (
            <section className="card">
              <h2>Rejection</h2>
              <dl className="dl">
                <dt>Rejected by</dt>
                <dd>{declinedByCustomer ? 'The customer (declined the quotation)' : request.decidedByAdmin ? `${request.decidedByAdmin.firstname} ${request.decidedByAdmin.lastname}` : 'An administrator'}</dd>
                <dt>Reason</dt><dd>{request.rejectionReason?.trim() || <span className="muted">No reason given</span>}</dd>
                <dt>Date</dt><dd>{formatDateTime(request.decidedAt)}</dd>
              </dl>
            </section>
          ) : null}

          {status === 'COMPLETED' ? <OutcomeCard request={request} /> : null}

          <section className="card">
            <h2>History</h2>
            <dl className="dl">
              <dt>Submitted</dt><dd>{formatDateTime(request.createdAt)}</dd>
              <dt>Decision</dt><dd>{formatDateTime(request.decidedAt)}</dd>
              <dt>Completed</dt><dd>{formatDateTime(request.completedAt)}</dd>
              <dt>Last updated</dt><dd>{formatDateTime(request.updatedAt)}</dd>
            </dl>
          </section>
        </div>

        <aside className="detail-side">
          <section className="card">
            <h2>Customer</h2>
            <dl className="dl dl-stack">
              <dt>Name</dt><dd>{request.customerInfo.firstName} {request.customerInfo.lastName}</dd>
              <dt>Email</dt><dd><a className="link" href={`mailto:${request.customerInfo.email}`}>{request.customerInfo.email}</a></dd>
              <dt>Phone</dt><dd><a className="link" href={`tel:${request.customerInfo.phoneNumber}`}>{request.customerInfo.phoneNumber}</a></dd>
            </dl>
          </section>

          <section className="card">
            <h2>Actions</h2>
            <Actions request={request} onOpen={open} />
          </section>
        </aside>
      </div>

      {dialog === 'quote' || dialog === 'editQuote' ? (
        <QuotationDialog
          initial={dialog === 'editQuote' && quotation ? { amount: quotation.amount, description: quotation.description } : undefined}
          busy={act.isPending}
          error={act.error}
          onCancel={close}
          onSubmit={(amount, description) =>
            act.mutate(() => dialog === 'editQuote' && quotation
              ? quotationsApi.update(quotation.id, amount, description)
              : quotationsApi.create(request.id, amount, description))}
        />
      ) : null}

      {dialog === 'reject' ? (
        <RejectDialog busy={act.isPending} error={act.error} onCancel={close} onSubmit={reason => setStatus('REJECTED', reason)} />
      ) : null}

      {dialog === 'withdraw' && quotation ? (
        <ConfirmDialog
          title="Withdraw quotation"
          message="The customer will no longer be able to respond to this quotation and the request goes back to Pending. You can send a new quotation afterwards."
          confirmLabel="Withdraw quotation" danger busy={act.isPending} error={act.error} onCancel={close}
          onConfirm={() => act.mutate(() => quotationsApi.remove(quotation.id))}
        />
      ) : null}

      {dialog === 'start' ? (
        <ConfirmDialog
          title="Start work"
          message={`Mark request #${request.id} as in progress? The customer will see that work has started.`}
          confirmLabel="Mark in progress" busy={act.isPending} error={act.error} onCancel={close}
          onConfirm={() => setStatus('IN_PROGRESS')}
        />
      ) : null}

      {dialog === 'complete' ? (
        <ConfirmDialog
          title="Complete request"
          message={`Mark request #${request.id} as completed? The customer is notified and can then pay for the service. This cannot be undone.`}
          confirmLabel="Mark completed" busy={act.isPending} error={act.error} onCancel={close}
          onConfirm={() => setStatus('COMPLETED')}
        />
      ) : null}

    </>
  );
}

function quotationLabel(status: 'AWAITING_CUSTOMER_RESPONSE' | 'ACCEPTED' | 'REJECTED') {
  return status === 'AWAITING_CUSTOMER_RESPONSE' ? 'Awaiting customer response' : status === 'ACCEPTED' ? 'Accepted' : 'Declined';
}

function OutcomeCard({ request }: { request: RequestDetail }) {
  const { review } = request;
  return (
    <section className="card">
      <h2>Payment and feedback</h2>
      <dl className="dl">
        <dt>Payment</dt>
        <dd>{request.paid ? <span className="pill pill-ok">Paid</span> : <span className="pill pill-warn">Not paid yet</span>}</dd>
        <dt>Customer review</dt>
        <dd>
          {review ? (
            <>
              <strong>{review.rating} / 5</strong>
              {review.comment?.trim() ? <p className="review-text">{review.comment.trim()}</p> : <span className="muted"> · no comment</span>}
              <div className="muted">{formatDate(review.createdAt)}</div>
            </>
          ) : <span className="muted">No review yet</span>}
        </dd>
      </dl>
    </section>
  );
}

function Actions({ request, onOpen }: { request: RequestDetail; onOpen: (name: DialogName) => void }) {
  const status = request.serviceRequestStatus;
  const note = (text: string): ReactNode => <p className="muted">{text}</p>;

  switch (status) {
    case 'PENDING':
      return (
        <div className="actions">
          {note('Send a quotation to accept this request, or reject it with a reason.')}
          <button type="button" className="btn btn-primary" onClick={() => onOpen('quote')}>Send quotation</button>
          <button type="button" className="btn btn-danger-outline" onClick={() => onOpen('reject')}>Reject request</button>
        </div>
      );
    case 'AWAITING_CUSTOMER_RESPONSE':
      return (
        <div className="actions">
          {note('Waiting for the customer to accept or decline the quotation. You can change it until they respond.')}
          <button type="button" className="btn" onClick={() => onOpen('editQuote')} disabled={!request.quotation}>Edit quotation</button>
          <button type="button" className="btn btn-danger-outline" onClick={() => onOpen('withdraw')} disabled={!request.quotation}>Withdraw quotation</button>
        </div>
      );
    case 'SCHEDULED':
      return (
        <div className="actions">
          {note('The customer accepted. Start work when the team is on site.')}
          <button type="button" className="btn btn-primary" onClick={() => onOpen('start')}>Start work</button>
        </div>
      );
    case 'IN_PROGRESS':
      return (
        <div className="actions">
          {note('Work is under way. Mark it completed when the job is done.')}
          <button type="button" className="btn btn-primary" onClick={() => onOpen('complete')}>Mark as completed</button>
        </div>
      );
    case 'COMPLETED':
      return note('This request is complete. There is nothing more to do; the customer can pay and leave a review.');
    case 'REJECTED':
      return note('This request is closed.');
  }
}

function QuotationDialog({ initial, busy, error, onSubmit, onCancel }: {
  initial?: { amount: number; description: string | null };
  busy: boolean;
  error: unknown;
  onSubmit: (amount: number, description: string) => void;
  onCancel: () => void;
}) {
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [touched, setTouched] = useState(false);
  const parsed = parseAmount(amount);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (parsed === null || busy) return;
    onSubmit(parsed, description.trim());
  };

  return (
    <Modal title={initial ? 'Edit quotation' : 'Send quotation'} onClose={onCancel} busy={busy}>
      {!initial ? <p className="muted">Sending a quotation accepts the request and asks the customer to accept or decline the amount.</p> : null}
      <form onSubmit={submit} noValidate>
        <FormError error={error} />
        <div className="field">
          <label htmlFor="quotation-amount">Amount (GHS)</label>
          <input
            id="quotation-amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
            autoFocus aria-invalid={touched && parsed === null} aria-describedby={touched && parsed === null ? 'quotation-amount-error' : undefined}
          />
          {touched && parsed === null ? <small id="quotation-amount-error" className="field-error">Enter an amount above 0 with at most 2 decimal places.</small> : null}
        </div>
        <label className="field">
          <span>Notes for the customer (optional)</span>
          <textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={1000} rows={4} />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Send quotation'}</button>
        </div>
      </form>
    </Modal>
  );
}

function RejectDialog({ busy, error, onSubmit, onCancel }: {
  busy: boolean;
  error: unknown;
  onSubmit: (reason: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState('');
  const trimmed = reason.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed || busy) return;
    onSubmit(trimmed);
  };

  return (
    <Modal title="Reject request" onClose={onCancel} busy={busy}>
      <p className="muted">The customer will see this reason. A rejected request cannot be reopened.</p>
      <form onSubmit={submit} noValidate>
        <FormError error={error} />
        <label className="field">
          <span>Reason</span>
          <textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={255} rows={4} autoFocus />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-danger" disabled={busy || !trimmed}>{busy ? 'Rejecting…' : 'Reject request'}</button>
        </div>
      </form>
    </Modal>
  );
}
