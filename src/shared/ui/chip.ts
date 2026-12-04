/** Nút lọc dạng viên thuốc, viền mảnh; vùng bấm tối thiểu 48px. */
export const chip = (active: boolean): string =>
  `inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-full border text-base font-semibold transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400 ${
    active ? 'bg-ocean-700 border-ocean-700 text-white shadow-sm' : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-ocean-50 hover:border-ocean-300'
  }`;
