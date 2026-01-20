// API型定義

export interface Facility {
  id: string;
  name: string;
  displayName?: string; // GH一覧表示用（nameと同じ値）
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
  isAdditional: boolean;  // 追加棟かどうか
  additionalNumber: number;  // 0=本館, 1-9=追加1〜追加9
  eventType?: string;  // イベント種別（減少時のみ「減少」）
  decreaseEventDate?: string | null;  // 減少イベントの日付（減少済みの場合）
  hasFutureDecrease?: boolean;  // 将来の減少予定あり
  futureDecreaseDate?: string | null;  // 将来の減少発効日
  capacityBeforeDecrease?: number | null;  // 減少前の定員（将来減少がある場合のみ）
  roomNumbersBeforeDecrease?: string[] | null;  // 減少前の部屋番号（将来減少がある場合のみ）
}

export interface GhMetaResponse {
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  shiftScheduleUrl?: string; // ← 追加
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

export interface MonthlyStaffHours {
  weekdaysInMonth: number;        // 平日の日数
  totalMonthlyHours: number;      // 平日日数×8時間
  sewanin: number;                // 世話人の月の配置時間（合計）
  seikatsu: number;               // 生活支援員の月の配置時間（合計）
  kasanTotal: number;             // 加算時間の月の配置時間
  sewaninKasan?: number;          // 世話人への配分加算時間
  seikatsuKasan?: number;         // 生活支援員への配分加算時間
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
  isAdditional: boolean;  // 後方互換性のため残す
  additionalNumber: number;  // 0=本館, 1-9=追加1〜追加9
  pattern: number;
  patternLabel: string;
  average: Average;
  staffHours: StaffHours;
  monthlyStaffHours?: MonthlyStaffHours;  // 月の配置時間
  periodDetails?: PeriodDetails;      // パターン2,3の場合
  fiscalYearData?: FiscalYearData;    // パターン4の場合
  decreaseEventDate?: string | null;  // 減少イベントの日付（減少済みの場合）
  hasFutureDecrease?: boolean;  // 将来の減少予定あり
  futureDecreaseDate?: string | null;  // 将来の減少発効日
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
  monthlyStaffHours?: MonthlyStaffHours;  // 施設全体の月の配置時間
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
  average?: Average;  // 区分別平均と合計平均
  sewanin?: {
    total: number;
    kasan: number;
  };
  seikatsu?: {
    total: number;
    kasan: number;
  };
  kasanTotal?: number;
  monthlyStaffHours?: MonthlyStaffHours;  // 月間配置時間
  calculationPattern?: string | null;  // 計算パターン情報（例: "本館:① 開所から半年以内（定員×0.9）, 追加1:② 直近6か月実績"）
}
