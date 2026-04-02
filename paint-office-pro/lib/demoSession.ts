import type { CompanyRole } from "@/lib/permissions";

export type AuthUser = {
  userId: string;
  email: string;
  fullName: string;
  role: CompanyRole;
  companyId: string;
  companyName: string;
};

export const DEFAULT_DEMO_SESSION: AuthUser = {
  userId: "demo-owner-1",
  email: "owner@paintofficepro.com",
  fullName: "Demo Owner",
  role: "owner",
  companyId: "company-demo-1",
  companyName: "Demo Painting Company",
};

export const DEMO_USERS: AuthUser[] = [
  {
    userId: "demo-owner-1",
    email: "owner@paintofficepro.com",
    fullName: "Demo Owner",
    role: "owner",
    companyId: "company-demo-1",
    companyName: "Demo Painting Company",
  },
  {
    userId: "demo-office-1",
    email: "office@paintofficepro.com",
    fullName: "Demo Office",
    role: "office",
    companyId: "company-demo-1",
    companyName: "Demo Painting Company",
  },
  {
    userId: "demo-manager-1",
    email: "manager@paintofficepro.com",
    fullName: "Demo Manager",
    role: "manager",
    companyId: "company-demo-1",
    companyName: "Demo Painting Company",
  },
  {
    userId: "demo-estimator-1",
    email: "estimator@paintofficepro.com",
    fullName: "Demo Estimator",
    role: "estimator",
    companyId: "company-demo-1",
    companyName: "Demo Painting Company",
  },
  {
    userId: "demo-employee-1",
    email: "employee@paintofficepro.com",
    fullName: "Demo Employee",
    role: "employee",
    companyId: "company-demo-1",
    companyName: "Demo Painting Company",
  },
  {
    userId: "demo-sub-1",
    email: "subcontractor@paintofficepro.com",
    fullName: "Demo Subcontractor",
    role: "subcontractor",
    companyId: "company-demo-1",
    companyName: "Demo Painting Company",
  },
];// Paste full working code here