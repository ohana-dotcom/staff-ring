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
  unitName: string;
  room: string;
  residentName: string;
  kubun: string;
  days: number;
  changeDate: string;
  errors: string[];
}

export interface Average {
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
}

export interface MonthData {
  year: number;
  month: number;
  days: number;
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

export interface PeriodDetails {
  months: Array<{ year: number; month: number }>;
  data: MonthData[];
}

export interface FiscalYearData {
  fiscalYear: string;
  confirmedAverage: number;
  confirmedAverageByKubun: {
    '1以下': number;
    '2': number;
    '3': number;
    '4': number;
    '5': number;
    '6': number;
  };
  months: MonthData[];
}

export interface UnitResult {
  unitName: string;
  openingDate: string;
  capacity: number;
  isAdditional: boolean;
  pattern: number;
  patternLabel: string;
  average: Average;
  staffHours: StaffHours;
  periodDetails?: PeriodDetails;      // パターン2,3の場合
  fiscalYearData?: FiscalYearData;    // パターン4の場合
}

export interface TotalStaffHours {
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
    ghCode: string;
    displayName: string;
  };
  targetMonth: string;
  prevMonth: {
    year: number;
    month: number;
    days: number;
  };
  unitResults: UnitResult[];
  totalStaffHours: TotalStaffHours;
  inputRows: InputRow[];
}

export interface ApiError {
  error: string;
  message: string;
}

export interface HistoricalResult {
  ghCode: string;
  targetMonth: string; // "YYYY-MM"
  dataExists: boolean;
  sewanin?: {
    total: number;
    kasan: number;
  };
  seikatsu?: {
    total: number;
    kasan: number;
  };
  kasanTotal?: number;
}
