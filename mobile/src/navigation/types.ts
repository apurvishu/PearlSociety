export type AuthStackParamList = {
  SignIn: undefined;
  OtpVerify: {
    email: string;
    purpose: 'signup_verification' | 'login' | 'admin_login';
    societyId?: number;
    cooldownSeconds: number;
    infoMessage?: string;
  };
};

export type ResidentTabParamList = {
  Overview: undefined;
  Upload: undefined;
  Submissions: undefined;
  Ledger: undefined;
  Account: undefined;
};

export type TreasurerTabParamList = {
  Queue: undefined;
  BankFeed: undefined;
  Audit: undefined;
  Account: undefined;
};

export type AdminTabParamList = {
  Overview: undefined;
  Queue: undefined;
  BankFeed: undefined;
  Billing: undefined;
  More: undefined;
};

export type AppRootStackParamList = {
  MainTabs: undefined;
  Notifications: undefined;
  SocietyManage: undefined;
  AuditLedger: undefined;
  AccountDetails: undefined;
};
