export type CompanyRole =
  | "owner"
  | "office"
  | "manager"
  | "estimator"
  | "employee"
  | "subcontractor"
  | "worker"
  | "viewer";

export type PermissionSet = {
  canViewAllWorkOrders: boolean;
  canViewAssignedOnly: boolean;
  canAssignWorkOrders: boolean;
  canScheduleWorkOrders: boolean;
  canEditWorkOrders: boolean;
  canCompleteWorkOrders: boolean;
  canStartEndJobs: boolean;
  canManageCustomers: boolean;
  canManageEstimates: boolean;
  canManageInvoices: boolean;
  canManageTeam: boolean;
};

export function getPermissionsForRole(role: CompanyRole): PermissionSet {
  switch (role) {
    case "owner":
      return {
        canViewAllWorkOrders: true,
        canViewAssignedOnly: false,
        canAssignWorkOrders: true,
        canScheduleWorkOrders: true,
        canEditWorkOrders: true,
        canCompleteWorkOrders: true,
        canStartEndJobs: true,
        canManageCustomers: true,
        canManageEstimates: true,
        canManageInvoices: true,
        canManageTeam: true,
      };

    case "manager":
      return {
        canViewAllWorkOrders: true,
        canViewAssignedOnly: false,
        canAssignWorkOrders: true,
        canScheduleWorkOrders: true,
        canEditWorkOrders: true,
        canCompleteWorkOrders: true,
        canStartEndJobs: true,
        canManageCustomers: true,
        canManageEstimates: true,
        canManageInvoices: false,
        canManageTeam: false,
      };

    case "office":
      return {
        canViewAllWorkOrders: true,
        canViewAssignedOnly: false,
        canAssignWorkOrders: true,
        canScheduleWorkOrders: true,
        canEditWorkOrders: true,
        canCompleteWorkOrders: false,
        canStartEndJobs: true,
        canManageCustomers: true,
        canManageEstimates: true,
        canManageInvoices: true,
        canManageTeam: false,
      };

    case "estimator":
      return {
        canViewAllWorkOrders: true,
        canViewAssignedOnly: false,
        canAssignWorkOrders: false,
        canScheduleWorkOrders: false,
        canEditWorkOrders: false,
        canCompleteWorkOrders: false,
        canStartEndJobs: false,
        canManageCustomers: true,
        canManageEstimates: true,
        canManageInvoices: false,
        canManageTeam: false,
      };

    case "employee":
      return {
        canViewAllWorkOrders: false,
        canViewAssignedOnly: true,
        canAssignWorkOrders: false,
        canScheduleWorkOrders: false,
        canEditWorkOrders: false,
        canCompleteWorkOrders: false,
        canStartEndJobs: true,
        canManageCustomers: false,
        canManageEstimates: false,
        canManageInvoices: false,
        canManageTeam: false,
      };

    case "subcontractor":
    case "worker":
      return {
        canViewAllWorkOrders: false,
        canViewAssignedOnly: true,
        canAssignWorkOrders: false,
        canScheduleWorkOrders: false,
        canEditWorkOrders: false,
        canCompleteWorkOrders: false,
        canStartEndJobs: true,
        canManageCustomers: false,
        canManageEstimates: false,
        canManageInvoices: false,
        canManageTeam: false,
      };

    case "viewer":
    default:
      return {
        canViewAllWorkOrders: false,
        canViewAssignedOnly: true,
        canAssignWorkOrders: false,
        canScheduleWorkOrders: false,
        canEditWorkOrders: false,
        canCompleteWorkOrders: false,
        canStartEndJobs: false,
        canManageCustomers: false,
        canManageEstimates: false,
        canManageInvoices: false,
        canManageTeam: false,
      };
  }
}// Paste full working code here