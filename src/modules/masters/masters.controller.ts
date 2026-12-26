import { NextFunction, Request, Response } from 'express';
import { badRequest, forbidden } from '../../errors/httpErrors';
import {
  createDepartmentSchema,
  createDesignationSchema,
  createDistrictSchema,
  createEducationSchema,
  createGenderSchema,
  createPincodeSchema,
  createRoleSchema,
  createSkillSchema,
  createStateSchema,
  createUnitSchema,
  ListMastersQuery,
  MasterType,
  masterTypeParamSchema,
  toggleMasterStatusSchema,
} from './masters.schema';
import { createMaster, listMasters, lookupPincode, toggleMasterStatus, updateMaster } from './masters.service';

function parseType(req: Request): MasterType {
  const parsed = masterTypeParamSchema.safeParse(req.params);
  if (!parsed.success) {
    throw badRequest('Invalid master type.');
  }
  return parsed.data.type;
}

function getBodySchema(type: MasterType) {
  switch (type) {
    case 'departments':
      return createDepartmentSchema;
    case 'units':
      return createUnitSchema;
    case 'designations':
      return createDesignationSchema;
    case 'skills':
      return createSkillSchema;
    case 'educations':
      return createEducationSchema;
    case 'genders':
      return createGenderSchema;
    case 'states':
      return createStateSchema;
    case 'districts':
      return createDistrictSchema;
    case 'pincodes':
      return createPincodeSchema;
    case 'roles':
      return createRoleSchema;
  }
}

function assertWritePermission(req: Request, type: MasterType): void {
  const role = req.user?.role_name;
  if (type === 'roles' && role !== 'Super Admin') {
    throw forbidden('Only Super Admin can manage roles.');
  }
  if (role !== 'Super Admin' && role !== 'HR Manager') {
    throw forbidden('You do not have permission to manage masters.');
  }
}

export async function lookupPincodeHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const code = String(req.params.code || '').trim();
    if (!/^\d{6}$/.test(code)) {
      throw badRequest('PIN code must be exactly 6 digits.');
    }
    const result = await lookupPincode(code);
    res.json({ pincode: result });
  } catch (err) {
    next(err);
  }
}

export async function listMastersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const type = parseType(req);
    if (type === 'roles' && req.user?.role_name !== 'Super Admin') {
      throw forbidden('Only Super Admin can access roles.');
    }
    const items = await listMasters(type, req.query as unknown as ListMastersQuery, req.user!.role_name);
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

export async function createMasterHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const type = parseType(req);
    assertWritePermission(req, type);
    const schema = getBodySchema(type);
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    const item = await createMaster(
      type,
      parsed.data,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
}

export async function updateMasterHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const type = parseType(req);
    assertWritePermission(req, type);
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw badRequest('Invalid master record ID.');
    }
    const schema = getBodySchema(type);
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    const item = await updateMaster(
      type,
      id,
      parsed.data,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.json({ item });
  } catch (err) {
    next(err);
  }
}

export async function toggleMasterStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const type = parseType(req);
    assertWritePermission(req, type);
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw badRequest('Invalid master record ID.');
    }
    const parsed = toggleMasterStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    const item = await toggleMasterStatus(
      type,
      id,
      parsed.data.is_active,
      req.user!.user_id,
      req.user!.role_name,
      req.clientIp,
    );
    res.json({ item });
  } catch (err) {
    next(err);
  }
}
