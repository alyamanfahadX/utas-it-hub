/*
 * What moving between pages looks like. A link says what it does (its `transitionTypes`), and each
 * <ViewTransition> picks its class from that. The classes are styled at the end of globals.css.
 */

/** A page slides the way you read when you go from one year to another. Anything else is a short fade. */
export const pageMotion = { "year-next": "page-next", "year-back": "page-back", default: "page" };
export const yearMove = (from: number | null, to: number) => (from === null || from === to ? undefined : [to > from ? "year-next" : "year-back"]);

/** A course's tile grows into the cover of its page, and back. Only the one you opened moves. */
export const openCourse = (code: string) => [`open-${code}`];
export const closeCourse = (code: string) => [`close-${code}`];
export const coverMotion = (code: string) => ({ [`open-${code}`]: "cover", [`close-${code}`]: "uncover", default: "none" });
