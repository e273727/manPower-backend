export interface NormalizedMasterItem {
  id: number;
  name: string;
  department_id?: number;
  department_name?: string;
  state_id?: number;
  state_name?: string;
  district_id?: number;
  district_name?: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}
