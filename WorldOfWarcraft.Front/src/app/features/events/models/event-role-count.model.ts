import { EventRoleOption } from "./event-role";

/** Players signed up in a role, out of its places. */
export interface EventRoleCount extends EventRoleOption {
    places: number;
    registered: number;
}
