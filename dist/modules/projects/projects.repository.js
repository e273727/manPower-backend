"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.projectsRepository = exports.projectInclude = void 0;
const prisma_1 = require("../../lib/prisma");
exports.projectInclude = {
    projectManager: {
        select: {
            employee_id: true,
            employee_code: true,
            employee_name: true,
            employee_email: true,
            designation: { select: { designation_name: true } },
        },
    },
};
exports.projectsRepository = {
    findMany(where, skip, take) {
        return Promise.all([
            prisma_1.prisma.projectMaster.findMany({
                where,
                include: exports.projectInclude,
                orderBy: { project_id: 'desc' },
                skip,
                take,
            }),
            prisma_1.prisma.projectMaster.count({ where }),
        ]);
    },
    findById(projectId) {
        return prisma_1.prisma.projectMaster.findUnique({
            where: { project_id: projectId },
            include: exports.projectInclude,
        });
    },
};
