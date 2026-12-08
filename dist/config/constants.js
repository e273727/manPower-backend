"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_PAGE_SIZE = exports.DEFAULT_PAGE_SIZE = exports.AUDIT_ACTION_TYPES = exports.PROJECT_ACTIVITY_STATUSES = exports.EMPLOYEE_ACTIVITY_STATUSES = exports.ALLOWED_ROLES = exports.ROLES = void 0;
exports.ROLES = {
    SUPER_ADMIN: 'Super Admin',
    HR_MANAGER: 'HR Manager',
    PROJECT_MANAGER: 'Project Manager',
};
exports.ALLOWED_ROLES = [
    exports.ROLES.SUPER_ADMIN,
    exports.ROLES.HR_MANAGER,
    exports.ROLES.PROJECT_MANAGER,
];
exports.EMPLOYEE_ACTIVITY_STATUSES = ['ACTIVE', 'RESIGNED', 'TERMINATED'];
exports.PROJECT_ACTIVITY_STATUSES = [
    'PLANNED',
    'ACTIVE',
    'ON_HOLD',
    'COMPLETED',
    'CANCELLED',
];
exports.AUDIT_ACTION_TYPES = ['INSERT', 'UPDATE', 'DELETE', 'SOFT_DELETE'];
exports.DEFAULT_PAGE_SIZE = 20;
exports.MAX_PAGE_SIZE = 100;
