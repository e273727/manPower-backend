export interface NormalizedMasterItem {
  id: number;
  name: string;
  department_id?: number;
  department_name?: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}
