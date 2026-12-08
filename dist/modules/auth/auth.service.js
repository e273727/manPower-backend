"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateUser = authenticateUser;
const httpErrors_1 = require("../../errors/httpErrors");
const hash_1 = require("../../lib/hash");
const jwt_1 = require("../../lib/jwt");
const auth_repository_1 = require("./auth.repository");
async function authenticateUser(input) {
    const loginKey = (input.identifier || input.username || input.email || '').trim();
    const userRecord = await auth_repository_1.authRepository.findAccountByIdentifier(loginKey);
    if (!userRecord) {
        throw (0, httpErrors_1.unauthorized)('Invalid credentials.');
    }
    const passwordValid = await (0, hash_1.verifyPassword)(input.password, userRecord.password_hash);
    if (!passwordValid) {
        throw (0, httpErrors_1.unauthorized)('Invalid credentials.');
    }
    if (!userRecord.is_active || !userRecord.role.is_active || !userRecord.employee.is_active) {
        throw (0, httpErrors_1.forbidden)('Account is deactivated. Contact your Super Admin.');
    }
    await auth_repository_1.authRepository.updateLastLogin(userRecord.user_id);
    const token = (0, jwt_1.signAccessToken)({
        sub: userRecord.user_id,
        role_id: userRecord.role_id,
        role_name: userRecord.role.role_name,
    });
    const user = {
        user_id: userRecord.user_id,
        employee_id: userRecord.employee_id,
        role_id: userRecord.role_id,
        role_name: userRecord.role.role_name,
        username: userRecord.username,
        employee_name: userRecord.employee.employee_name,
        employee_email: userRecord.employee.employee_email,
    };
    return { token, user };
}
