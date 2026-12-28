import { addMonths, monthDays } from "./calendar-month.util";

describe("monthDays", () => {
    it("fills whole weeks from Monday to Sunday", () => {
        const days = monthDays(new Date(2027, 0, 15));

        expect(days.length).toBe(35);
        expect(days[0]).toEqual(new Date(2026, 11, 28));
        expect(days[34]).toEqual(new Date(2027, 0, 31));
    });

    it("keeps one row per week when a month needs four or six of them", () => {
        expect(monthDays(new Date(2027, 1, 1)).length).toBe(28);
        expect(monthDays(new Date(2027, 4, 1)).length).toBe(42);
    });
});

describe("addMonths", () => {
    it("never skips a short month", () => {
        expect(addMonths(new Date(2027, 0, 31), 1)).toEqual(new Date(2027, 1, 1));
    });
});
