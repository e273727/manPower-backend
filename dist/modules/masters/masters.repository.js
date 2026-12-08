"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mastersRepository = void 0;
const prisma_1 = require("../../lib/prisma");
exports.mastersRepository = {
    findManyDepartments(where) {
        return prisma_1.prisma.departmentMaster.findMany({ where, orderBy: { department_name: 'asc' } });
    },
    findManyUnits(where) {
        return prisma_1.prisma.unitMaster.findMany({
            where,
            include: { department: { select: { department_name: true } } },
            orderBy: [{ department: { department_name: 'asc' } }, { unit_name: 'asc' }],
        });
    },
    findManyDesignations(where) {
        return prisma_1.prisma.designationMaster.findMany({ where, orderBy: { designation_name: 'asc' } });
    },
    findManySkills(where) {
        return prisma_1.prisma.skillMaster.findMany({ where, orderBy: { skill_name: 'asc' } });
    },
    findManyRoles(where) {
        return prisma_1.prisma.roleMaster.findMany({ where, orderBy: { role_id: 'asc' } });
    },
    findById(tx, type, id) {
        switch (type) {
            case 'departments':
                return tx.departmentMaster.findUnique({ where: { department_id: id } });
            case 'units':
                return tx.unitMaster.findUnique({ where: { unit_id: id } });
            case 'designations':
                return tx.designationMaster.findUnique({ where: { designation_id: id } });
            case 'skills':
                return tx.skillMaster.findUnique({ where: { skill_id: id } });
            case 'roles':
                return tx.roleMaster.findUnique({ where: { role_id: id } });
        }
    },
};
