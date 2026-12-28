import { eventPeriod, toDateField, toTimeField } from "./event-period.util";

describe("eventPeriod", () => {
    it("ends on the next day when the end time is not after the start time", () => {
        const period = eventPeriod("2027-01-31", "20:30", "00:15");

        expect(period).toEqual({ begin: new Date(2027, 0, 31, 20, 30), end: new Date(2027, 1, 1, 0, 15) });
    });

    it("refuses an empty field", () => {
        expect(eventPeriod("", "20:30", "23:30")).toBeNull();
        expect(eventPeriod("2027-01-31", "20:30", "")).toBeNull();
    });

    it("reads back what the fields show", () => {
        const begin = new Date(2027, 0, 5, 9, 5);

        expect(eventPeriod(toDateField(begin), toTimeField(begin), "10:00")?.begin).toEqual(begin);
    });
});
