/* eslint-disable @typescript-eslint/no-require-imports */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PearlSplash3D } from '../components/brand/PearlSplash3D';
import { ThemeProvider } from '../theme/ThemeContext';
import { UploadProofScreen } from '../screens/resident/UploadProofScreen';
import { RootNavigator } from '../navigation/RootNavigator';

interface MockMembership {
  membership_id: number;
  society_id: number;
  society_name: string;
  slug: string;
  role: 'resident' | 'treasurer' | 'admin';
  status: 'active' | 'pending';
  must_change_password?: boolean;
  flats: { flat_id: number; unit_number: string; is_primary: boolean }[];
}

let mockAuthState = {
  booting: false,
  user: null as null | {
    id: number;
    email: string;
    full_name: string;
    email_verified: boolean;
    memberships: MockMembership[];
  },
  activeMemberships: [] as MockMembership[],
  activeMembership: null as null | MockMembership,
  mustChangePassword: false,
  sessionMessage: null as string | null,
  clearSessionMessage: jest.fn(),
  applyAuthSession: jest.fn(),
  refreshProfile: jest.fn(),
  selectMembership: jest.fn(),
  markPasswordChanged: jest.fn(),
  signOut: jest.fn(),
};

jest.mock('../auth/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('../api/endpoints', () => {
  const actual = jest.requireActual('../api/endpoints');
  return {
    ...actual,
    listPublicSocieties: jest.fn(async () => [{ id: 1, name: 'Pearl Society', slug: 'pearl-society' }]),
    listPublicBuildings: jest.fn(async () => []),
    listSocieties: jest.fn(async () => [{ id: 1, name: 'Pearl Society', slug: 'pearl-society' }]),
    listSocietyFlats: jest.fn(async () => [{ id: 4, unit_number: 'A-402' }]),
    fetchResidentDashboard: jest.fn(async () => ({
      society: { id: 1, name: 'Pearl Society', slug: 'pearl-society', upi_id: 'pearl@upi' },
      flats: [{ flat_id: 4, unit_number: 'A-402', monthly_maintenance: 3000, is_primary: true, outstanding_balance: 3000 }],
      invoices: [],
    })),
    fetchNotifications: jest.fn(async () => ({ items: [], pagination: { page: 1, page_size: 10, total_items: 0, total_pages: 0 } })),
    fetchAdminSubmissions: jest.fn(async () => ({ items: [], pagination: { page: 1, page_size: 20, total_items: 0, total_pages: 0 } })),
    fetchBankTransactions: jest.fn(async () => ({ items: [], pagination: { page: 1, page_size: 100, total_items: 0, total_pages: 0 } })),
    fetchBankStatements: jest.fn(async () => ({ items: [], pagination: { page: 1, page_size: 10, total_items: 0, total_pages: 0 } })),
    fetchAdminDashboard: jest.fn(async () => ({
      society: { id: 1, name: 'Pearl Society', slug: 'pearl-society' },
      metrics: {
        total_flats: 4,
        total_billed: 12000,
        total_collected: 3000,
        total_outstanding: 9000,
        unpaid_count: 3,
        partially_paid_count: 0,
        paid_count: 1,
        overdue_count: 0,
      },
    })),
    fetchAdminFlatsSummary: jest.fn(async () => []),
  };
});

describe('PearlSplash3D Brand & Accessibility', () => {
  it('renders accessible loading state, static fallback, and skip button', async () => {
    const onSkip = jest.fn();
    const { getByText, getByLabelText } = await render(
      <ThemeProvider>
        <PearlSplash3D onSkip={onSkip} staticFallback />
      </ThemeProvider>
    );

    expect(getByText(/A more organised society/i)).toBeTruthy();
    expect(getByLabelText(/Loading Pearl Society/i)).toBeTruthy();

    await fireEvent.press(getByLabelText('Skip loading animation'));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });
});

describe('UploadProofScreen Financial Integrity Notice', () => {
  it('explicitly informs residents that proof upload is a claim only until admin/treasurer approval', async () => {
    mockAuthState.activeMembership = {
      membership_id: 10,
      society_id: 1,
      society_name: 'Pearl Society',
      slug: 'pearl-society',
      role: 'resident',
      status: 'active',
      flats: [{ flat_id: 4, unit_number: 'A-402', is_primary: true }],
    };

    const { getByText } = await render(
      <ThemeProvider>
        <UploadProofScreen onViewSubmissions={jest.fn()} />
      </ThemeProvider>
    );

    expect(getByText(/payment screenshot or PDF is a claim only/i)).toBeTruthy();
    expect(getByText(/do NOT credit your ledger/i)).toBeTruthy();
  });
});

describe('Role-Aware Navigation & Backend Capability Enforcement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows resident overview and never calls admin endpoints', async () => {
    const endpoints = require('../api/endpoints');
    const membership: MockMembership = {
      membership_id: 10,
      society_id: 1,
      society_name: 'Pearl Society',
      slug: 'pearl-society',
      role: 'resident',
      status: 'active',
      flats: [{ flat_id: 4, unit_number: 'A-402', is_primary: true }],
    };
    mockAuthState = {
      ...mockAuthState,
      booting: false,
      user: {
        id: 1,
        email: 'resident@pearlsociety.in',
        full_name: 'Resident User',
        email_verified: true,
        memberships: [membership],
      },
      activeMemberships: [membership],
      activeMembership: membership,
      mustChangePassword: false,
    };

    const { getByText } = await render(
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByText(/pearl@upi/)).toBeTruthy();
    });

    expect(endpoints.fetchResidentDashboard).toHaveBeenCalledWith(1);
    expect(endpoints.fetchAdminDashboard).not.toHaveBeenCalled();
    expect(endpoints.fetchAdminSubmissions).not.toHaveBeenCalled();
  });

  it('restricts treasurer navigation to Review, Bank Feed, Ledger & Audit, and Account without calling admin-only invoice endpoints', async () => {
    const endpoints = require('../api/endpoints');
    const membership: MockMembership = {
      membership_id: 20,
      society_id: 1,
      society_name: 'Pearl Society',
      slug: 'pearl-society',
      role: 'treasurer',
      status: 'active',
      flats: [],
    };
    mockAuthState = {
      ...mockAuthState,
      booting: false,
      user: {
        id: 2,
        email: 'treasurer@pearlsociety.in',
        full_name: 'Treasurer User',
        email_verified: true,
        memberships: [membership],
      },
      activeMemberships: [membership],
      activeMembership: membership,
      mustChangePassword: false,
    };

    const { getByText, queryByText } = await render(
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByText('Review Queue')).toBeTruthy();
    });

    expect(getByText('Bank Feed')).toBeTruthy();
    expect(getByText('Ledger & Audit')).toBeTruthy();
    expect(queryByText('Billing')).toBeNull();
    expect(endpoints.fetchAdminDashboard).not.toHaveBeenCalled();
    expect(endpoints.fetchAdminFlatsSummary).not.toHaveBeenCalled();
  });

  it('loads admin overview and full admin tabs when active role is admin', async () => {
    const endpoints = require('../api/endpoints');
    const membership: MockMembership = {
      membership_id: 30,
      society_id: 1,
      society_name: 'Pearl Society',
      slug: 'pearl-society',
      role: 'admin',
      status: 'active',
      must_change_password: false,
      flats: [],
    };
    mockAuthState = {
      ...mockAuthState,
      booting: false,
      user: {
        id: 3,
        email: 'admin@pearlsociety.in',
        full_name: 'Admin User',
        email_verified: true,
        memberships: [membership],
      },
      activeMemberships: [membership],
      activeMembership: membership,
      mustChangePassword: false,
    };

    const { getByText } = await render(
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByText('Collected')).toBeTruthy();
    });

    expect(endpoints.fetchAdminDashboard).toHaveBeenCalledWith(1);
    expect(endpoints.fetchAdminFlatsSummary).toHaveBeenCalledWith(1);
  });

  it('enforces forced password change screen before entering admin workspace when mustChangePassword is true', async () => {
    const membership: MockMembership = {
      membership_id: 30,
      society_id: 1,
      society_name: 'Pearl Society',
      slug: 'pearl-society',
      role: 'admin',
      status: 'active',
      must_change_password: true,
      flats: [],
    };
    mockAuthState = {
      ...mockAuthState,
      booting: false,
      user: {
        id: 3,
        email: 'admin@pearlsociety.in',
        full_name: 'Admin User',
        email_verified: true,
        memberships: [membership],
      },
      activeMemberships: [membership],
      activeMembership: membership,
      mustChangePassword: true,
    };

    const { getByText } = await render(
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByText('Password Update Required')).toBeTruthy();
    });
  });

  it('routes verified users without active memberships to OnboardingScreen', async () => {
    const pendingMembership: MockMembership = {
      membership_id: 40,
      society_id: 1,
      society_name: 'Pearl Society',
      slug: 'pearl-society',
      role: 'resident',
      status: 'pending',
      flats: [{ flat_id: 4, unit_number: 'A-402', is_primary: true }],
    };
    mockAuthState = {
      ...mockAuthState,
      booting: false,
      user: {
        id: 4,
        email: 'pending@pearlsociety.in',
        full_name: 'Pending Resident',
        email_verified: true,
        memberships: [pendingMembership],
      },
      activeMemberships: [],
      activeMembership: null,
      mustChangePassword: false,
    };

    const { getByText } = await render(
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByText('Your Society Membership Requests')).toBeTruthy();
    });
  });
});
