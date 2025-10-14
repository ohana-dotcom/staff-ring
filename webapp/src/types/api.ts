// API型定義

export interface Facility {
  id: string;
  name: string;
  url?: string;
  openingDate: string;
  capacity: number;
  roomNumbers: string[];
  units?: FacilityUnit[];
}

export interface FacilityUnit {
  name: string;
  unitName: string; // 完全なユニット名（必須）
  openingDate: string;
  capacity: number;
  roomNumbers?: string[];
}

export interface GhMetaResponse {
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  facilities: Facility[];
}

export interface InputRow {
  facilityUnit: string;
  room: string;
  residentName: string;
  kubun: string;
  days: number;
  changeDate: string;
  errors: string[];
}

export interface Average {
  pattern: number;
  patternLabel: string;
  period: {
    from: string;
    to: string;
    days: number;
  } | null;
  byKubun: {
    '1以下': number;
    '2': number;
    '3': number;
    '4': number;
    '5': number;
    '6': number;
  };
  total: number;
}

export interface StaffHours {
  sewanin: number;
  seikatsu: number;
  kasanTotal: number;
  kasanAllocation: {
    sewanin: number;
    seikatsu: number;
    status: string;
  };
}

export interface CalcResponse {
  facility: {
    id: string;
    name: string;
    units: FacilityUnit[];
  };
  targetMonth: string;
  prevMonth: {
    year: number;
    month: number;
    days: number;
  };
  inputRows: InputRow[];
  average: Average;
  staffHours: StaffHours;
}

export interface ApiError {
  error: string;
  message: string;
}
