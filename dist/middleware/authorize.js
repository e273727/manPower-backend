"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorize = authorize;
const httpErrors_1 = require("../errors/httpErrors");
function authorize(...roles) {
    return (req, _res, next) => {
        if (!req.user) {
            next((0, httpErrors_1.unauthorized)());
            return;
        }
        if (!roles.includes(req.user.role_name)) {
            next((0, httpErrors_1.forbidden)());
            return;
        }
        next();
    };
}
