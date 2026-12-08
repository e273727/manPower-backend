"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
const bcrypt_1 = __importDefault(require("bcrypt"));
const BCRYPT_ROUNDS = 10;
async function hashPassword(plaintext) {
    return bcrypt_1.default.hash(plaintext, BCRYPT_ROUNDS);
}
async function verifyPassword(plaintext, hash) {
    return bcrypt_1.default.compare(plaintext, hash);
}
