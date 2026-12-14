import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from '../App';
import { AuthProvider } from '../auth/AuthContext';

type Json = Record<string, unknown>;

const customer = { id: 5, firstName: 'Ama', lastName: 'Mensah', email: 'ama@example.com', phoneNumber: '0240000000' };
let requestState: Json;
let calls: { method: string; url: string; body: unknown; auth: string | null }[];

function detail(overrides: Json = {}): Json {
  return {
    id: 12, customerInfo: customer, serviceType: 'WASTE_COLLECTION', description: 'Bins overflowing',
    districtInfo: { id: 1, name: 'Sekondi' }, address: '12 Market Rd', preferredDate: '2026-12-20T09:00:00',
    serviceRequestStatus: 'PENDING', decidedByAdmin: null, decidedAt: null, rejectionReason: null, completedAt: null,
    createdAt: '2026-12-10T08:00:00', updatedAt: null, quotation: null, paid: false, review: null, ...overrides,
  };
}

function summary(status: string) {
  return { id: 12, serviceType: 'WASTE_COLLECTION', serviceRequestStatus: status, preferredDate: '2026-12-20T09:00:00', customerName: 'Ama Mensah', createdAt: '2026-12-10T08:00:00' };
}

function respond(status: number, body?: unknown) {
  return Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
}

function mockBackend() {
  calls = [];
  vi.stubGlobal('fetch', vi.fn((input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const method = init.method ?? 'GET';
    const headers = (init.headers ?? {}) as Record<string, string>;
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, url: url.pathname + url.search, body, auth: headers.Authorization ?? null });

    if (url.pathname === '/api/v1/auth/admin/login') {
      return body.password === 'correct-horse'
        ? respond(200, { tokenType: 'Bearer', accessToken: 'jwt-token', expiresIn: 3600, user: { id: 1, firstName: 'Kofi', lastName: 'Admin', email: 'kofi@example.com', role: 'ADMIN' } })
        : respond(401, { status: 401, message: 'Invalid email or password' });
    }
    if (url.pathname === '/api/v1/service-request/customer-request' && method === 'GET') {
      const status = url.searchParams.get('status') ?? '';
      const matching = status === requestState.serviceRequestStatus;
      return respond(200, { content: matching ? [summary(status)] : [], totalElements: matching ? 1 : 0, totalPages: matching ? 1 : 0, number: 0, size: 15 });
    }
    if (url.pathname === '/api/v1/service-request/customer-request/12' && method === 'GET') return respond(200, requestState);
    if (url.pathname === '/api/v1/quotations' && method === 'POST') {
      requestState = detail({ serviceRequestStatus: 'AWAITING_CUSTOMER_RESPONSE', quotation: { id: 3, amount: body.amount, description: body.description ?? null, status: 'AWAITING_CUSTOMER_RESPONSE' } });
      return respond(201, { id: 3 });
    }
    if (url.pathname === '/api/v1/service-request/customer-request/12' && method === 'PATCH') {
      requestState = detail({ serviceRequestStatus: body.serviceRequestStatus, rejectionReason: body.rejectionReason ?? null });
      return respond(200, requestState);
    }
    return respond(404, { status: 404, message: 'not mocked: ' + url.pathname });
  }));
}

function renderApp(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider><App /></AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function signIn(user: ReturnType<typeof userEvent.setup>, password = 'correct-horse') {
  await user.type(await screen.findByLabelText('Email'), 'kofi@example.com');
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('admin portal', () => {
  beforeEach(() => { requestState = detail(); mockBackend(); });
  afterEach(() => vi.unstubAllGlobals());

  it('sends signed-out visitors to the login page', async () => {
    renderApp('/requests');
    expect(await screen.findByRole('heading', { name: 'Administrator sign in' })).toBeInTheDocument();
  });

  it('shows the backend message for a wrong password and stays on the login page', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await signIn(user, 'wrong');
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(sessionStorage.length).toBe(0);
  });

  it('signs in, then shows status counts and the pending queue', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await signIn(user);
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    const pendingCard = await screen.findByRole('link', { name: /Pending/ });
    await waitFor(() => expect(within(pendingCard).getByText('1')).toBeInTheDocument());
    expect(await screen.findByText('Ama Mensah')).toBeInTheDocument();
    expect(calls.filter(c => c.url.includes('customer-request')).every(c => c.auth === 'Bearer jwt-token')).toBe(true);
  });

  it('sends a quotation from a pending request and moves it to awaiting customer', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await signIn(user);
    await user.click(await screen.findByRole('link', { name: '#12' }));
    expect(await screen.findByRole('heading', { name: 'Request #12' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Send quotation' }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText('Amount (GHS)'), '0');
    await user.click(within(dialog).getByRole('button', { name: 'Send quotation' }));
    expect(within(dialog).getByText(/above 0 with at most 2 decimal places/)).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText('Amount (GHS)'));
    await user.type(within(dialog).getByLabelText('Amount (GHS)'), '150.50');
    await user.type(within(dialog).getByLabelText(/Notes for the customer/), 'Two bins');
    await user.click(within(dialog).getByRole('button', { name: 'Send quotation' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls.find(c => c.method === 'POST' && c.url === '/api/v1/quotations')?.body)
      .toEqual({ serviceRequestId: 12, amount: 150.5, description: 'Two bins' });
    expect(await screen.findByText('Waiting for the customer to accept or decline the quotation. You can change it until they respond.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit quotation' })).toBeEnabled();
  });

  it('requires a reason before a request can be rejected', async () => {
    const user = userEvent.setup();
    renderApp('/');
    await signIn(user);
    await user.click(await screen.findByRole('link', { name: '#12' }));
    await user.click(await screen.findByRole('button', { name: 'Reject request' }));
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Reject request' });
    expect(submit).toBeDisabled();
    await user.type(within(dialog).getByLabelText('Reason'), 'Outside our service area');
    expect(submit).toBeEnabled();
    await user.click(submit);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls.find(c => c.method === 'PATCH')?.body).toEqual({ serviceRequestStatus: 'REJECTED', rejectionReason: 'Outside our service area' });
    expect(await screen.findByText('Outside our service area')).toBeInTheDocument();
  });

  it('only offers the next valid step for a scheduled request', async () => {
    requestState = detail({ serviceRequestStatus: 'SCHEDULED' });
    const user = userEvent.setup();
    renderApp('/');
    await signIn(user);
    await user.click(await screen.findByRole('link', { name: /Scheduled/ }));
    await user.click(await screen.findByRole('link', { name: '#12' }));
    expect(await screen.findByRole('button', { name: 'Start work' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject request' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as completed' })).not.toBeInTheDocument();
  });
});
