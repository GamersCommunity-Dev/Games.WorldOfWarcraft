export interface EventPeriod {
    begin: Date;
    end: Date;
}

const pad = (value: number): string => String(value).padStart(2, "0");

/** Value of a `date` field, in the visitor's time zone. */
export function toDateField(date: Date | null | undefined): string {
    return date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : "";
}

/** Value of a `time` field, in the visitor's time zone. */
export function toTimeField(date: Date | null | undefined): string {
    return date ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : "";
}

/** An end that is not after the beginning is on the next day: a raid often goes past midnight. */
export function eventPeriod(date: string, beginTime: string, endTime: string): EventPeriod | null {
    const begin = new Date(`${date}T${beginTime}`);
    const end = new Date(`${date}T${endTime}`);
    if (isNaN(begin.getTime()) || isNaN(end.getTime())) {
        return null;
    }
    if (end <= begin) {
        end.setDate(end.getDate() + 1);
    }
    return { begin, end };
}
