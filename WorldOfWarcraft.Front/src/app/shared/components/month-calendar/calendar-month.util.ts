const DAYS_IN_WEEK = 7;

export function startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function addDays(date: Date, days: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function addMonths(date: Date, months: number): Date {
    return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

/** Days shown for a month: whole weeks, from Monday to Sunday. */
export function monthDays(month: Date): Date[] {
    const first = startOfMonth(month);
    const leading = (first.getDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
    const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const weeks = Math.ceil((leading + length) / DAYS_IN_WEEK);
    return Array.from({ length: weeks * DAYS_IN_WEEK }, (_, index) => addDays(first, index - leading));
}
